'use client';

import React, {
  FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { Button } from '@gitroom/react/form/button';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { useMediaDirectory } from '@gitroom/react/helpers/use.media.directory';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import {
  CANVAS_PRESETS,
  DEFAULT_IMAGE_FILTERS,
  EditorElement,
  EditorState,
  FONT_FAMILIES,
  GRADIENT_PRESETS,
  IMAGE_FILTER_PRESETS,
  ImageElement,
  SOLID_COLORS,
  ShapeElement,
  ShapeKind,
  TEMPLATE_LIST,
  TextElement,
  buildTemplateState,
  nextElementId,
} from '@gitroom/frontend/components/launches/editor/editor.types';
import {
  ensureStateImages,
  exportEditorToBlob,
  loadImageSafely,
  renderEditorCanvas,
} from '@gitroom/frontend/components/launches/editor/editor.renderer';

type SidebarTab =
  | 'templates'
  | 'text'
  | 'images'
  | 'shapes'
  | 'background'
  | 'ai'
  | 'layers';

type HandleKind =
  | 'move'
  | 'rotate'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

interface DragSession {
  kind: HandleKind;
  elementId: string;
  startClientX: number;
  startClientY: number;
  orig: EditorElement;
}

const MAX_HISTORY = 40;
const SNAP_THRESHOLD = 8;
const QUICK_EMOJIS = ['🚀', '🔥', '✨', '💡', '📣', '✅', '🎯', '💬', '👇', '⭐'];

const cloneState = (s: EditorState): EditorState =>
  JSON.parse(JSON.stringify(s)) as EditorState;

const clampNum = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, val));

export interface OpenSourceMediaEditorProps {
  setMedia: (params: { id: string; path: string }[]) => void;
  type?: 'image' | 'video';
  closeModal: () => void;
  width?: number;
  height?: number;
}

export const OpenSourceMediaEditor: FC<OpenSourceMediaEditorProps> = ({
  setMedia,
  closeModal,
  width,
  height,
}) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const user = useUser();
  const mediaDirectory = useMediaDirectory();
  const { billingEnabled } = useVariables();

  const initialWidth = width && width >= 200 ? width : 1080;
  const initialHeight = height && height >= 200 ? height : 1350;

  const [state, setState] = useState<EditorState>(() =>
    buildTemplateState('announcement', initialWidth, initialHeight)
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SidebarTab>('templates');

  const [history, setHistory] = useState<EditorState[]>(() => [
    buildTemplateState('announcement', initialWidth, initialHeight),
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [zoom, setZoom] = useState(0.5);
  const [autoZoom, setAutoZoom] = useState(true);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({
    x: false,
    y: false,
  });
  const [exporting, setExporting] = useState(false);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiGeneratedUrl, setAiGeneratedUrl] = useState<string | null>(null);
  const [aiCreditId, setAiCreditId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imagesCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const dragRef = useRef<DragSession | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [renderVersion, setRenderVersion] = useState(0);

  const selectedElement = useMemo(
    () => state.elements.find((e) => e.id === selectedId) || null,
    [state.elements, selectedId]
  );

  const pushHistory = useCallback(
    (next: EditorState) => {
      const snapshot = cloneState(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const appended = [...sliced, snapshot];
        return appended.length > MAX_HISTORY
          ? appended.slice(appended.length - MAX_HISTORY)
          : appended;
      });
      setHistoryIndex((prev) => Math.min(prev + 1, MAX_HISTORY - 1));
    },
    [historyIndex]
  );

  const commitState = useCallback(
    (updater: (prev: EditorState) => EditorState) => {
      setState((prev) => {
        const next = updater(prev);
        pushHistory(next);
        return next;
      });
    },
    [pushHistory]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setState(cloneState(history[nextIdx]));
    setEditingTextId(null);
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setState(cloneState(history[nextIdx]));
    setEditingTextId(null);
  }, [history, historyIndex]);

  // Preload images referenced by canvas state
  useEffect(() => {
    let active = true;
    ensureStateImages(state, imagesCacheRef.current).then(() => {
      if (active) {
        setRenderVersion((v) => v + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [state]);

  // Draw canvas on every state or loaded image change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderEditorCanvas(ctx, state, imagesCacheRef.current);
  }, [state, renderVersion]);

  // Auto-fit zoom when container resizes or canvas dimensions change
  const recomputeFitZoom = useCallback(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const availW = Math.max(180, el.clientWidth - 64);
    const availH = Math.max(180, el.clientHeight - 64);
    const fitted = Math.min(availW / state.width, availH / state.height, 1);
    setZoom(Math.max(0.1, Number(fitted.toFixed(3))));
  }, [state.width, state.height]);

  useEffect(() => {
    if (!autoZoom) return;
    recomputeFitZoom();
    const el = stageContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => recomputeFitZoom());
    observer.observe(el);
    return () => observer.disconnect();
  }, [autoZoom, recomputeFitZoom]);

  // Media library query for Images tab
  const loadLibrary = useCallback(async () => {
    const res = await fetch('/media?page=1');
    return res.json();
  }, [fetch]);

  const { data: mediaData } = useSWR(
    activeTab === 'images' ? 'editor-media-library' : null,
    loadLibrary
  );

  const libraryImages = useMemo(() => {
    const list = mediaData?.results || [];
    return list.filter((item: any) => !hasExtension(item.path, 'mp4'));
  }, [mediaData]);

  // AI credits query when user tier has image_generator
  const loadCredits = useCallback(async () => {
    if (!billingEnabled) {
      return { credits: 1000 };
    }
    const res = await fetch('/copilot/credits', { method: 'GET' });
    return res.json();
  }, [billingEnabled, fetch]);

  const { data: creditsData, mutate: mutateCredits } = useSWR(
    user?.tier?.image_generator && activeTab === 'ai'
      ? 'editor-copilot-credits'
      : null,
    loadCredits
  );

  const updateElement = useCallback(
    (id: string, patch: Partial<EditorElement>, recordHistory = false) => {
      const apply = (prev: EditorState): EditorState => ({
        ...prev,
        elements: prev.elements.map((el) =>
          el.id === id ? ({ ...el, ...patch } as EditorElement) : el
        ),
      });
      if (recordHistory) {
        commitState(apply);
      } else {
        setState(apply);
      }
    },
    [commitState]
  );

  const addElement = useCallback(
    (el: EditorElement) => {
      commitState((prev) => ({
        ...prev,
        elements: [...prev.elements, el],
      }));
      setSelectedId(el.id);
      setEditingTextId(null);
    },
    [commitState]
  );

  const deleteElement = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        elements: prev.elements.filter((el) => el.id !== id),
      }));
      if (selectedId === id) {
        setSelectedId(null);
      }
      if (editingTextId === id) {
        setEditingTextId(null);
      }
    },
    [commitState, selectedId, editingTextId]
  );

  const duplicateElement = useCallback(
    (id: string) => {
      const target = stateRef.current.elements.find((e) => e.id === id);
      if (!target) return;
      const copy: EditorElement = {
        ...JSON.parse(JSON.stringify(target)),
        id: nextElementId(target.kind),
        name: `${target.name} (2)`,
        x: Math.round(target.x + 28),
        y: Math.round(target.y + 28),
      };
      addElement(copy);
    },
    [addElement]
  );

  const moveLayer = useCallback(
    (id: string, direction: 'up' | 'down') => {
      commitState((prev) => {
        const idx = prev.elements.findIndex((e) => e.id === id);
        if (idx === -1) return prev;
        const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
        if (targetIdx < 0 || targetIdx >= prev.elements.length) return prev;
        const next = [...prev.elements];
        const [item] = next.splice(idx, 1);
        next.splice(targetIdx, 0, item);
        return { ...prev, elements: next };
      });
    },
    [commitState]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        if (e.key === 'Escape' && editingTextId) {
          setEditingTextId(null);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedId) {
        e.preventDefault();
        duplicateElement(selectedId);
        return;
      }

      if (!selectedId) return;
      const currentEl = stateRef.current.elements.find(
        (el) => el.id === selectedId
      );
      if (!currentEl || currentEl.locked) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteElement(selectedId);
        return;
      }

      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateElement(selectedId, { x: currentEl.x - step }, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateElement(selectedId, { x: currentEl.x + step }, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateElement(selectedId, { y: currentEl.y - step }, true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateElement(selectedId, { y: currentEl.y + step }, true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedId,
    editingTextId,
    handleUndo,
    handleRedo,
    duplicateElement,
    deleteElement,
    updateElement,
  ]);

  // Pointer drag / resize / rotate handlers
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const session = dragRef.current;
      if (!session) return;

      const dx = (e.clientX - session.startClientX) / zoom;
      const dy = (e.clientY - session.startClientY) / zoom;
      const orig = session.orig;
      const curState = stateRef.current;

      if (session.kind === 'move') {
        let nextX = Math.round(orig.x + dx);
        let nextY = Math.round(orig.y + dy);

        const canvasMidX = curState.width / 2;
        const canvasMidY = curState.height / 2;
        const elMidX = nextX + orig.width / 2;
        const elMidY = nextY + orig.height / 2;

        let snappedX = false;
        let snappedY = false;

        if (Math.abs(elMidX - canvasMidX) <= SNAP_THRESHOLD) {
          nextX = Math.round(canvasMidX - orig.width / 2);
          snappedX = true;
        }
        if (Math.abs(elMidY - canvasMidY) <= SNAP_THRESHOLD) {
          nextY = Math.round(canvasMidY - orig.height / 2);
          snappedY = true;
        }

        setSnapGuides({ x: snappedX, y: snappedY });
        updateElement(session.elementId, { x: nextX, y: nextY }, false);
        return;
      }

      if (session.kind === 'rotate') {
        const canvasRect = canvasRef.current?.getBoundingClientRect();
        if (!canvasRect) return;
        const centerX = canvasRect.left + (orig.x + orig.width / 2) * zoom;
        const centerY = canvasRect.top + (orig.y + orig.height / 2) * zoom;
        const angle =
          (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) /
            Math.PI +
          90;
        const normalized = Math.round(((angle % 360) + 360) % 360);
        const snapped =
          normalized < 5 || normalized > 355
            ? 0
            : Math.abs(normalized - 90) < 4
            ? 90
            : Math.abs(normalized - 180) < 4
            ? 180
            : Math.abs(normalized - 270) < 4
            ? 270
            : normalized;
        updateElement(session.elementId, { rotation: snapped }, false);
        return;
      }

      let x = orig.x;
      let y = orig.y;
      let w = orig.width;
      let h = orig.height;
      const minSize = 24;

      if (session.kind.includes('e')) {
        w = Math.max(minSize, Math.round(orig.width + dx));
      }
      if (session.kind.includes('s')) {
        h = Math.max(minSize, Math.round(orig.height + dy));
      }
      if (session.kind.includes('w')) {
        const nextW = Math.max(minSize, Math.round(orig.width - dx));
        x = Math.round(orig.x + (orig.width - nextW));
        w = nextW;
      }
      if (session.kind.includes('n')) {
        const nextH = Math.max(minSize, Math.round(orig.height - dy));
        y = Math.round(orig.y + (orig.height - nextH));
        h = nextH;
      }

      updateElement(session.elementId, { x, y, width: w, height: h }, false);
    };

    const onPointerUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setSnapGuides({ x: false, y: false });
      pushHistory(stateRef.current);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [zoom, updateElement, pushHistory]);

  const startDrag = (
    e: React.PointerEvent,
    el: EditorElement,
    kind: HandleKind
  ) => {
    e.stopPropagation();
    setSelectedId(el.id);
    if (el.locked) return;
    if (editingTextId && editingTextId !== el.id) {
      setEditingTextId(null);
    }
    dragRef.current = {
      kind,
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      orig: JSON.parse(JSON.stringify(el)),
    };
  };

  // Add helpers
  const addTextPreset = (
    preset: 'heading' | 'subheading' | 'body' | 'badge',
    customText?: string
  ) => {
    const s = Math.min(state.width, state.height);
    const config =
      preset === 'heading'
        ? {
            name: 'Heading',
            text: customText || 'Ana Başlık',
            fontSize: Math.round(s * 0.08),
            fontWeight: '800' as const,
            w: Math.round(state.width * 0.78),
            h: Math.round(s * 0.16),
          }
        : preset === 'subheading'
        ? {
            name: 'Subheading',
            text: customText || 'Dikkat çeken alt başlık',
            fontSize: Math.round(s * 0.048),
            fontWeight: '700' as const,
            w: Math.round(state.width * 0.74),
            h: Math.round(s * 0.11),
          }
        : preset === 'badge'
        ? {
            name: 'CTA Badge',
            text: customText || 'Şimdi Keşfet →',
            fontSize: Math.round(s * 0.034),
            fontWeight: '700' as const,
            w: Math.round(state.width * 0.42),
            h: Math.round(s * 0.085),
            bg: '#10b981',
            color: '#042f2e',
          }
        : {
            name: 'Body Text',
            text: customText || 'Buraya açıklama metnini yazabilirsin.',
            fontSize: Math.round(s * 0.036),
            fontWeight: '400' as const,
            w: Math.round(state.width * 0.74),
            h: Math.round(s * 0.14),
          };

    const el: TextElement = {
      id: nextElementId('text'),
      name: config.name,
      kind: 'text',
      text: config.text,
      x: Math.round((state.width - config.w) / 2),
      y: Math.round((state.height - config.h) / 2),
      width: config.w,
      height: config.h,
      rotation: 0,
      opacity: 1,
      fontFamily: 'Inter',
      fontSize: config.fontSize,
      fontWeight: config.fontWeight,
      fontStyle: 'normal',
      align: 'center',
      color: (config as any).color || '#ffffff',
      lineHeight: 1.25,
      ...((config as any).bg
        ? { backgroundColor: (config as any).bg, padding: 16, borderRadius: 999 }
        : {}),
    };
    addElement(el);
  };

  const addShapePreset = (shape: ShapeKind) => {
    const s = Math.min(state.width, state.height);
    const w =
      shape === 'line'
        ? Math.round(state.width * 0.5)
        : shape === 'pill'
        ? Math.round(s * 0.42)
        : Math.round(s * 0.34);
    const h =
      shape === 'line'
        ? 8
        : shape === 'pill'
        ? Math.round(s * 0.11)
        : Math.round(s * 0.34);

    const el: ShapeElement = {
      id: nextElementId('shape'),
      name: shape.charAt(0).toUpperCase() + shape.slice(1),
      kind: 'shape',
      shape,
      x: Math.round((state.width - w) / 2),
      y: Math.round((state.height - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      fill: '#10b981',
      stroke: '',
      strokeWidth: 0,
      borderRadius: shape === 'rounded' ? 28 : shape === 'pill' ? 999 : 0,
    };
    addElement(el);
  };

  const addImageSrc = async (src: string, creditId?: string, name = 'Image') => {
    try {
      const img = await loadImageSafely(src);
      imagesCacheRef.current.set(src, img);
      const iw = img.naturalWidth || 800;
      const ih = img.naturalHeight || 800;
      const maxDim = Math.round(Math.min(state.width, state.height) * 0.62);
      const scale = Math.min(maxDim / iw, maxDim / ih, 1);
      const w = Math.max(80, Math.round(iw * scale));
      const h = Math.max(80, Math.round(ih * scale));

      const el: ImageElement = {
        id: nextElementId('img'),
        name,
        kind: 'image',
        src,
        x: Math.round((state.width - w) / 2),
        y: Math.round((state.height - h) / 2),
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        fit: 'cover',
        borderRadius: 16,
        ...(creditId ? { creditId } : {}),
        filters: { ...DEFAULT_IMAGE_FILTERS },
      };
      addElement(el);
    } catch {
      toaster.show(
        t('editor_image_load_error', 'Could not load image onto canvas'),
        'warning'
      );
    }
  };

  const handleLocalFiles = (files: FileList | null) => {
    if (!files?.length) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          addImageSrc(reader.result, undefined, file.name);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAiGenerate = async () => {
    if ((creditsData?.credits ?? 1) <= 0) {
      if (user?.role === 'USER') {
        toaster.show(
          t(
            'no_ai_credits_ask_admin',
            'You have no AI credits left. Please ask an admin of your organization.'
          ),
          'warning'
        );
        return;
      }
      window.open('/billing', '_blank');
      return;
    }

    if (!aiPrompt.trim()) {
      toaster.show(
        t('editor_ai_prompt_required', 'Please type your image prompt'),
        'warning'
      );
      return;
    }

    setAiLoading(true);
    setAiGeneratedUrl(null);
    try {
      const req = await fetch('/media/generate-image', {
        method: 'POST',
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      if (!req.ok) {
        throw new Error('Failed');
      }
      mutateCredits();
      const res = await req.json();
      setAiGeneratedUrl(res.output);
      setAiCreditId(res.creditId || null);
    } catch {
      toaster.show(
        t('editor_ai_failed', 'Could not generate image, please try again.'),
        'warning'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportMedia = async () => {
    setExporting(true);
    setSelectedId(null);
    setEditingTextId(null);
    try {
      const blob = await exportEditorToBlob(state, imagesCacheRef.current);
      const formData = new FormData();
      formData.append('file', blob, 'media.png');

      const creditIds = Array.from(
        new Set(
          state.elements
            .filter((el): el is ImageElement => el.kind === 'image' && !!el.creditId)
            .map((el) => el.creditId!)
        )
      );
      if (creditIds.length) {
        formData.append('creditIds', creditIds.join(','));
      }

      const res = await fetch('/media/upload-simple', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!data?.id || !data?.path) {
        throw new Error('Invalid upload response');
      }
      setMedia([{ id: data.id, path: data.path }]);
      closeModal();
    } catch {
      toaster.show(
        t('editor_export_failed', 'Failed to export or upload media.'),
        'warning'
      );
    } finally {
      setExporting(false);
    }
  };

  const applyCanvasPreset = (w: number, h: number) => {
    commitState((prev) => ({
      ...prev,
      width: clampNum(w, 200, 4096),
      height: clampNum(h, 200, 4096),
    }));
    setAutoZoom(true);
  };

  const tabs: Array<{ id: SidebarTab; label: string; icon: string }> = [
    { id: 'templates', label: t('editor_tab_templates', 'Şablonlar'), icon: '▦' },
    { id: 'text', label: t('editor_tab_text', 'Metin'), icon: 'T' },
    { id: 'images', label: t('editor_tab_images', 'Görseller'), icon: '🖼' },
    { id: 'shapes', label: t('editor_tab_shapes', 'Şekiller'), icon: '◆' },
    { id: 'background', label: t('editor_tab_background', 'Arka Plan'), icon: '◐' },
    ...(user?.tier?.image_generator
      ? [{ id: 'ai' as SidebarTab, label: t('editor_tab_ai', 'AI Görsel'), icon: '✨' }]
      : []),
    { id: 'layers', label: t('editor_tab_layers', 'Katmanlar'), icon: '☰' },
  ];

  const editingTextEl = useMemo(
    () =>
      editingTextId
        ? (state.elements.find(
            (e) => e.id === editingTextId && e.kind === 'text'
          ) as TextElement | undefined)
        : undefined,
    [editingTextId, state.elements]
  );

  return (
    <div className="flex flex-col w-full h-[78vh] min-h-[540px] max-h-[820px] bg-[#0d1117] text-white rounded-[12px] border border-white/10 overflow-hidden select-none">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-[10px] px-[14px] py-[10px] bg-[#131922] border-b border-white/10">
        <div className="flex flex-wrap items-center gap-[8px]">
          <select
            aria-label="Canvas size preset"
            value={`${state.width}x${state.height}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              if (w && h) applyCanvasPreset(w, h);
            }}
            className="h-[32px] px-[10px] rounded-[6px] bg-[#0d1117] border border-white/15 text-[12px] text-white"
          >
            {!CANVAS_PRESETS.some(
              (p) => p.width === state.width && p.height === state.height
            ) && (
              <option value={`${state.width}x${state.height}`}>
                {`${t('editor_custom_size', 'Özel')} (${state.width}×${state.height})`}
              </option>
            )}
            {CANVAS_PRESETS.map((p) => (
              <option key={p.id} value={`${p.width}x${p.height}`}>
                {p.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-[4px] text-[11px] text-white/60">
            <input
              type="number"
              min={200}
              max={4096}
              value={state.width}
              onChange={(e) =>
                applyCanvasPreset(Number(e.target.value) || 1080, state.height)
              }
              className="w-[62px] h-[30px] px-[6px] rounded-[6px] bg-[#0d1117] border border-white/15 text-[12px] text-white text-center"
            />
            <span>×</span>
            <input
              type="number"
              min={200}
              max={4096}
              value={state.height}
              onChange={(e) =>
                applyCanvasPreset(state.width, Number(e.target.value) || 1080)
              }
              className="w-[62px] h-[30px] px-[6px] rounded-[6px] bg-[#0d1117] border border-white/15 text-[12px] text-white text-center"
            />
          </div>

          <div className="h-[20px] w-[1px] bg-white/10 mx-[2px]" />

          <button
            type="button"
            disabled={historyIndex <= 0}
            onClick={handleUndo}
            title={t('editor_undo', 'Geri Al (Ctrl+Z)')}
            className="h-[30px] px-[10px] rounded-[6px] bg-white/5 hover:bg-white/10 disabled:opacity-35 text-[12px]"
          >
            ↶ {t('editor_undo_short', 'Geri')}
          </button>
          <button
            type="button"
            disabled={historyIndex >= history.length - 1}
            onClick={handleRedo}
            title={t('editor_redo', 'İleri Al (Ctrl+Y)')}
            className="h-[30px] px-[10px] rounded-[6px] bg-white/5 hover:bg-white/10 disabled:opacity-35 text-[12px]"
          >
            ↷ {t('editor_redo_short', 'İleri')}
          </button>

          <div className="h-[20px] w-[1px] bg-white/10 mx-[2px]" />

          <div className="flex items-center gap-[4px]">
            <button
              type="button"
              onClick={() => {
                setAutoZoom(false);
                setZoom((z) => clampNum(Number((z - 0.1).toFixed(2)), 0.1, 2));
              }}
              className="w-[28px] h-[30px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[13px]"
            >
              −
            </button>
            <span className="w-[44px] text-center text-[12px] tabular-nums text-white/80">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                setAutoZoom(false);
                setZoom((z) => clampNum(Number((z + 0.1).toFixed(2)), 0.1, 2));
              }}
              className="w-[28px] h-[30px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[13px]"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoZoom(true);
                recomputeFitZoom();
              }}
              className={clsx(
                'h-[30px] px-[8px] rounded-[6px] text-[11px]',
                autoZoom
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-white/5 hover:bg-white/10 text-white/80'
              )}
            >
              {t('editor_fit', 'Sığdır')}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-[8px]">
          {selectedElement && (
            <div className="flex items-center gap-[4px] mr-[6px]">
              <button
                type="button"
                onClick={() => moveLayer(selectedElement.id, 'up')}
                title={t('editor_bring_forward', 'Öne Getir')}
                className="h-[30px] px-[8px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[11px]"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => moveLayer(selectedElement.id, 'down')}
                title={t('editor_send_backward', 'Arkaya Gönder')}
                className="h-[30px] px-[8px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[11px]"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => duplicateElement(selectedElement.id)}
                title={t('editor_duplicate', 'Çoğalt (Ctrl+D)')}
                className="h-[30px] px-[9px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[11px]"
              >
                {t('editor_duplicate_short', 'Çoğalt')}
              </button>
              <button
                type="button"
                onClick={() => deleteElement(selectedElement.id)}
                title={t('editor_delete', 'Sil')}
                className="h-[30px] px-[9px] rounded-[6px] bg-red-500/15 hover:bg-red-500/25 text-red-300 text-[11px]"
              >
                {t('editor_delete', 'Sil')}
              </button>
            </div>
          )}

          <Button
            loading={exporting}
            onClick={handleExportMedia}
            className="h-[34px] px-[16px] rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-[600]"
          >
            {t('use_this_media', 'Use this media')}
          </Button>
        </div>
      </div>

      {/* Main 3-Pane Workspace */}
      <div className="flex flex-1 min-h-0">
        {/* Left Navigation + Tool Panel */}
        <div className="flex border-r border-white/10 bg-[#11161f] shrink-0">
          {/* Vertical Icon Rail */}
          <div className="w-[74px] flex flex-col gap-[4px] p-[8px] border-r border-white/10 bg-[#0d1117]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={clsx(
                  'flex flex-col items-center justify-center gap-[4px] py-[10px] px-[4px] rounded-[8px] text-[10px] font-[600] transition-colors',
                  activeTab === tab.id
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-white/65 hover:bg-white/5 hover:text-white'
                )}
              >
                <span className="text-[15px] leading-none">{tab.icon}</span>
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Left Drawer Content */}
          <div className="w-[248px] p-[12px] overflow-y-auto flex flex-col gap-[12px]">
            {activeTab === 'templates' && (
              <>
                <div className="text-[12px] font-[600] text-white/80">
                  {t('editor_templates_title', 'Hazır Şablonlar')}
                </div>
                <div className="grid grid-cols-2 gap-[8px]">
                  {TEMPLATE_LIST.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        const next = buildTemplateState(
                          tpl.id,
                          state.width,
                          state.height
                        );
                        commitState(() => next);
                        setSelectedId(null);
                        setEditingTextId(null);
                      }}
                      className="group flex flex-col rounded-[8px] overflow-hidden border border-white/10 hover:border-emerald-400/60 bg-[#0d1117] text-start transition-colors"
                    >
                      <div
                        className="h-[74px] w-full p-[8px] flex flex-col justify-between"
                        style={{ background: tpl.previewBg }}
                      >
                        <span
                          className="w-[26px] h-[6px] rounded-full"
                          style={{ background: tpl.accent }}
                        />
                        <div className="space-y-[3px]">
                          <div className="h-[6px] w-3/4 rounded bg-white/80" />
                          <div className="h-[4px] w-1/2 rounded bg-white/45" />
                        </div>
                      </div>
                      <div className="px-[8px] py-[6px] text-[11px] font-[500] text-white/85 truncate">
                        {t(tpl.titleKey, tpl.defaultTitle)}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'text' && (
              <>
                <div className="text-[12px] font-[600] text-white/80">
                  {t('editor_add_text', 'Metin Ekle')}
                </div>
                <div className="flex flex-col gap-[8px]">
                  <button
                    type="button"
                    onClick={() => addTextPreset('heading')}
                    className="p-[10px] rounded-[8px] bg-white/5 hover:bg-white/10 border border-white/10 text-start font-[800] text-[16px]"
                  >
                    + {t('editor_text_heading', 'Başlık Ekle')}
                  </button>
                  <button
                    type="button"
                    onClick={() => addTextPreset('subheading')}
                    className="p-[10px] rounded-[8px] bg-white/5 hover:bg-white/10 border border-white/10 text-start font-[700] text-[13px]"
                  >
                    + {t('editor_text_subheading', 'Alt Başlık Ekle')}
                  </button>
                  <button
                    type="button"
                    onClick={() => addTextPreset('body')}
                    className="p-[10px] rounded-[8px] bg-white/5 hover:bg-white/10 border border-white/10 text-start font-[400] text-[12px] text-white/80"
                  >
                    + {t('editor_text_body', 'Gövde Metni Ekle')}
                  </button>
                  <button
                    type="button"
                    onClick={() => addTextPreset('badge')}
                    className="p-[10px] rounded-[8px] bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-center font-[700] text-[12px] text-emerald-300"
                  >
                    + {t('editor_text_cta', 'Buton / Etiket Rozeti')}
                  </button>
                </div>

                <div className="text-[11px] font-[600] text-white/60 mt-[6px]">
                  {t('editor_quick_emojis', 'Hızlı İkonlar')}
                </div>
                <div className="flex flex-wrap gap-[6px]">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => addTextPreset('heading', emoji)}
                      className="w-[36px] h-[36px] rounded-[8px] bg-white/5 hover:bg-white/15 flex items-center justify-center text-[18px]"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'images' && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleLocalFiles(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleLocalFiles(e.dataTransfer.files);
                  }}
                  className="w-full py-[14px] px-[10px] rounded-[8px] border border-dashed border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/15 text-[12px] font-[600] text-emerald-300 text-center"
                >
                  + {t('editor_upload_image', 'Bilgisayardan Görsel Yükle')}
                </button>

                <div className="text-[12px] font-[600] text-white/80 mt-[4px]">
                  {t('editor_media_library', 'Medya Kütüphanesi')}
                </div>
                {!libraryImages.length ? (
                  <div className="text-[11px] text-white/50">
                    {t('editor_no_library_images', 'Kütüphanede görsel bulunamadı.')}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-[8px]">
                    {libraryImages.map((item: any) => {
                      const src = mediaDirectory.set(item.path);
                      return (
                        <div
                          key={item.id}
                          className="group relative aspect-square rounded-[8px] overflow-hidden border border-white/10 bg-[#0d1117]"
                        >
                          <img
                            src={src}
                            alt=""
                            onClick={() =>
                              addImageSrc(src, undefined, item.name || 'Media')
                            }
                            className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              commitState((prev) => ({
                                ...prev,
                                background: {
                                  type: 'image',
                                  src,
                                  overlayOpacity: 0.25,
                                },
                              }))
                            }
                            className="opacity-0 group-hover:opacity-100 absolute bottom-[4px] inset-x-[4px] py-[3px] rounded bg-black/75 text-[10px] text-white transition-opacity"
                          >
                            {t('editor_set_as_bg', 'Arka Plan Yap')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {activeTab === 'shapes' && (
              <>
                <div className="text-[12px] font-[600] text-white/80">
                  {t('editor_shapes_title', 'Şekiller ve Çerçeveler')}
                </div>
                <div className="grid grid-cols-2 gap-[8px]">
                  {(
                    [
                      { kind: 'rect', label: t('editor_shape_rect', 'Kare'), icon: '■' },
                      { kind: 'rounded', label: t('editor_shape_rounded', 'Kart'), icon: '▢' },
                      { kind: 'circle', label: t('editor_shape_circle', 'Daire'), icon: '●' },
                      { kind: 'pill', label: t('editor_shape_pill', 'Kapsül'), icon: '▬' },
                      { kind: 'line', label: t('editor_shape_line', 'Çizgi'), icon: '―' },
                      { kind: 'triangle', label: t('editor_shape_triangle', 'Üçgen'), icon: '▲' },
                      { kind: 'star', label: t('editor_shape_star', 'Yıldız'), icon: '★' },
                    ] as Array<{ kind: ShapeKind; label: string; icon: string }>
                  ).map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => addShapePreset(item.kind)}
                      className="flex flex-col items-center justify-center gap-[6px] p-[12px] rounded-[8px] bg-white/5 hover:bg-white/10 border border-white/10 text-[12px]"
                    >
                      <span className="text-[20px] text-emerald-300 leading-none">
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'background' && (
              <>
                <div className="text-[12px] font-[600] text-white/80">
                  {t('editor_solid_colors', 'Düz Renkler')}
                </div>
                <div className="flex flex-wrap gap-[8px] items-center">
                  {SOLID_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        commitState((prev) => ({
                          ...prev,
                          background: { type: 'solid', color },
                        }))
                      }
                      className="w-[28px] h-[28px] rounded-full border border-white/25 hover:scale-110 transition-transform"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <label className="w-[28px] h-[28px] rounded-full border border-dashed border-white/40 flex items-center justify-center text-[11px] cursor-pointer">
                    +
                    <input
                      type="color"
                      value={
                        state.background.type === 'solid'
                          ? state.background.color
                          : '#0f172a'
                      }
                      onChange={(e) =>
                        commitState((prev) => ({
                          ...prev,
                          background: { type: 'solid', color: e.target.value },
                        }))
                      }
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="text-[12px] font-[600] text-white/80 mt-[6px]">
                  {t('editor_gradients', 'Gradyanlar')}
                </div>
                <div className="grid grid-cols-3 gap-[8px]">
                  {GRADIENT_PRESETS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      title={g.label}
                      onClick={() =>
                        commitState((prev) => ({
                          ...prev,
                          background: {
                            type: 'gradient',
                            from: g.from,
                            to: g.to,
                            angle: g.angle,
                          },
                        }))
                      }
                      className="h-[42px] rounded-[8px] border border-white/15 hover:border-white/60 transition-colors"
                      style={{
                        background: `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                      }}
                    />
                  ))}
                </div>

                {state.background.type === 'gradient' && (
                  <label className="flex flex-col gap-[4px] text-[11px] text-white/70 mt-[6px]">
                    <span>
                      {t('editor_gradient_angle', 'Gradyan Açısı')}:{' '}
                      {state.background.angle}°
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={state.background.angle}
                      onChange={(e) => {
                        const angle = Number(e.target.value);
                        setState((prev) =>
                          prev.background.type === 'gradient'
                            ? {
                                ...prev,
                                background: { ...prev.background, angle },
                              }
                            : prev
                        );
                      }}
                      onMouseUp={() => pushHistory(stateRef.current)}
                    />
                  </label>
                )}

                {state.background.type === 'image' && (
                  <label className="flex flex-col gap-[4px] text-[11px] text-white/70 mt-[6px]">
                    <span>
                      {t('editor_bg_overlay', 'Karartma Katmanı')}:{' '}
                      {Math.round((state.background.overlayOpacity ?? 0) * 100)}%
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={Math.round(
                        (state.background.overlayOpacity ?? 0) * 100
                      )}
                      onChange={(e) => {
                        const overlayOpacity = Number(e.target.value) / 100;
                        setState((prev) =>
                          prev.background.type === 'image'
                            ? {
                                ...prev,
                                background: {
                                  ...prev.background,
                                  overlayOpacity,
                                },
                              }
                            : prev
                        );
                      }}
                      onMouseUp={() => pushHistory(stateRef.current)}
                    />
                  </label>
                )}
              </>
            )}

            {activeTab === 'ai' && user?.tier?.image_generator && (
              <>
                <div className="flex items-center justify-between text-[12px] font-[600] text-white/80">
                  <span>{t('generate_image_with_ai', 'Generate image with AI')}</span>
                  {typeof creditsData?.credits === 'number' && (
                    <span className="text-[11px] text-emerald-300">
                      {creditsData.credits}
                    </span>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={t(
                    'editor_ai_placeholder',
                    'Oluşturmak istediğin görseli tarif et...'
                  )}
                  className="w-full p-[8px] rounded-[8px] bg-[#0d1117] border border-white/15 text-[12px] text-white resize-none"
                />
                <Button
                  loading={aiLoading}
                  onClick={handleAiGenerate}
                  className="h-[34px] rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-[12px]"
                >
                  {t('editor_generate', 'Oluştur')}
                </Button>
                {aiGeneratedUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      addImageSrc(aiGeneratedUrl, aiCreditId || undefined, 'AI Image')
                    }
                    className="group relative rounded-[8px] overflow-hidden border border-white/15"
                  >
                    <img
                      src={aiGeneratedUrl}
                      alt=""
                      className="w-full h-auto object-cover"
                    />
                    <div className="py-[6px] text-[11px] bg-emerald-600 text-white font-[600]">
                      + {t('editor_insert_to_canvas', 'Tuvale Ekle')}
                    </div>
                  </button>
                )}
              </>
            )}

            {activeTab === 'layers' && (
              <>
                <div className="text-[12px] font-[600] text-white/80">
                  {t('editor_layers_title', 'Katman Sırası')}
                </div>
                {!state.elements.length ? (
                  <div className="text-[11px] text-white/50">
                    {t('editor_no_layers', 'Henüz katman yok.')}
                  </div>
                ) : (
                  <div className="flex flex-col gap-[6px]">
                    {[...state.elements].reverse().map((el) => (
                      <div
                        key={el.id}
                        onClick={() => setSelectedId(el.id)}
                        className={clsx(
                          'flex items-center justify-between gap-[6px] px-[8px] py-[6px] rounded-[6px] border cursor-pointer text-[11px]',
                          selectedId === el.id
                            ? 'border-emerald-400/60 bg-emerald-500/15'
                            : 'border-white/10 bg-[#0d1117] hover:bg-white/5'
                        )}
                      >
                        <span className="truncate flex-1">
                          {el.kind === 'text'
                            ? `T: ${el.text || el.name}`
                            : el.name}
                        </span>
                        <div className="flex items-center gap-[3px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateElement(el.id, { hidden: !el.hidden }, true);
                            }}
                            title="Visibility"
                            className="px-[4px] py-[2px] rounded bg-white/5 hover:bg-white/15"
                          >
                            {el.hidden ? '◌' : '👁'}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateElement(el.id, { locked: !el.locked }, true);
                            }}
                            title="Lock"
                            className="px-[4px] py-[2px] rounded bg-white/5 hover:bg-white/15"
                          >
                            {el.locked ? '🔒' : '🔓'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Center Interactive Stage */}
        <div
          ref={stageContainerRef}
          onClick={() => {
            setSelectedId(null);
            setEditingTextId(null);
          }}
          className="flex-1 min-w-0 min-h-0 overflow-auto flex items-center justify-center bg-[#090d13] relative p-[24px]"
        >
          <div
            className="relative shadow-2xl border border-white/15"
            style={{
              width: Math.round(state.width * zoom),
              height: Math.round(state.height * zoom),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <canvas
              ref={canvasRef}
              width={state.width}
              height={state.height}
              onClick={() => {
                setSelectedId(null);
                setEditingTextId(null);
              }}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
              }}
            />

            {/* Center Snap Guides */}
            {snapGuides.x && (
              <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1px] bg-emerald-400/80" />
            )}
            {snapGuides.y && (
              <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1px] bg-emerald-400/80" />
            )}

            {/* Element Hitboxes */}
            {state.elements.map((el) => {
              if (el.hidden) return null;
              const isSelected = el.id === selectedId;
              return (
                <div
                  key={el.id}
                  onPointerDown={(e) => startDrag(e, el, 'move')}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (el.kind === 'text' && !el.locked) {
                      setSelectedId(el.id);
                      setEditingTextId(el.id);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: el.x * zoom,
                    top: el.y * zoom,
                    width: el.width * zoom,
                    height: el.height * zoom,
                    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                    transformOrigin: 'center center',
                    cursor: el.locked ? 'default' : 'move',
                  }}
                  className={clsx(
                    isSelected
                      ? 'ring-2 ring-emerald-400'
                      : 'hover:ring-1 hover:ring-emerald-400/50'
                  )}
                >
                  {isSelected && !el.locked && editingTextId !== el.id && (
                    <>
                      {/* Top Rotate Handle */}
                      <div
                        onPointerDown={(e) => startDrag(e, el, 'rotate')}
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: -26,
                          transform: 'translateX(-50%)',
                        }}
                        className="w-[14px] h-[14px] rounded-full bg-emerald-400 border-2 border-[#0d1117] cursor-grab"
                      />

                      {(
                        [
                          { k: 'nw', cls: '-left-[5px] -top-[5px] cursor-nwse-resize' },
                          { k: 'n', cls: 'left-1/2 -translate-x-1/2 -top-[5px] cursor-ns-resize' },
                          { k: 'ne', cls: '-right-[5px] -top-[5px] cursor-nesw-resize' },
                          { k: 'e', cls: '-right-[5px] top-1/2 -translate-y-1/2 cursor-ew-resize' },
                          { k: 'se', cls: '-right-[5px] -bottom-[5px] cursor-nwse-resize' },
                          { k: 's', cls: 'left-1/2 -translate-x-1/2 -bottom-[5px] cursor-ns-resize' },
                          { k: 'sw', cls: '-left-[5px] -bottom-[5px] cursor-nesw-resize' },
                          { k: 'w', cls: '-left-[5px] top-1/2 -translate-y-1/2 cursor-ew-resize' },
                        ] as Array<{ k: HandleKind; cls: string }>
                      ).map((handle) => (
                        <div
                          key={handle.k}
                          onPointerDown={(e) => startDrag(e, el, handle.k)}
                          className={clsx(
                            'absolute w-[10px] h-[10px] rounded-[2px] bg-white border border-emerald-500',
                            handle.cls
                          )}
                        />
                      ))}
                    </>
                  )}
                </div>
              );
            })}

            {/* Inline Double-Click Text Editor Overlay */}
            {editingTextEl && (
              <textarea
                autoFocus
                value={editingTextEl.text}
                onChange={(e) =>
                  updateElement(editingTextEl.id, { text: e.target.value }, false)
                }
                onBlur={() => {
                  pushHistory(stateRef.current);
                  setEditingTextId(null);
                }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: editingTextEl.x * zoom,
                  top: editingTextEl.y * zoom,
                  width: Math.max(80, editingTextEl.width * zoom),
                  height: Math.max(40, editingTextEl.height * zoom),
                  fontSize: Math.max(12, editingTextEl.fontSize * zoom),
                  fontFamily: editingTextEl.fontFamily,
                  fontWeight: editingTextEl.fontWeight,
                  textAlign: editingTextEl.align,
                  transform: editingTextEl.rotation
                    ? `rotate(${editingTextEl.rotation}deg)`
                    : undefined,
                }}
                className="z-30 p-[6px] rounded-[4px] bg-[#0d1117]/90 text-white border-2 border-emerald-400 resize-none outline-none leading-snug"
              />
            )}
          </div>
        </div>

        {/* Right Contextual Inspector Panel */}
        <div className="w-[256px] p-[12px] border-l border-white/10 bg-[#11161f] overflow-y-auto shrink-0 flex flex-col gap-[12px]">
          {!selectedElement ? (
            <div className="text-[12px] text-white/55 flex flex-col gap-[8px]">
              <div className="font-[600] text-white/85">
                {t('editor_inspector', 'Özellikler')}
              </div>
              <p>
                {t(
                  'editor_select_hint',
                  'Düzenlemek için tuvalden bir katman seç. Metinleri çift tıklayarak doğrudan yazabilirsin.'
                )}
              </p>
              <div className="mt-[6px] p-[10px] rounded-[8px] bg-white/5 border border-white/10 text-[11px] space-y-[4px]">
                <div>Delete / Backspace — {t('editor_delete', 'Sil')}</div>
                <div>Ctrl+Z / Ctrl+Y — {t('editor_undo_short', 'Geri')} / {t('editor_redo_short', 'İleri')}</div>
                <div>Ctrl+D — {t('editor_duplicate_short', 'Çoğalt')}</div>
              </div>
            </div>
          ) : (
            <>
              <div className="text-[12px] font-[600] text-emerald-300 truncate">
                {selectedElement.name}
              </div>

              {selectedElement.kind === 'text' && (
                <>
                  <textarea
                    rows={3}
                    value={selectedElement.text}
                    onChange={(e) =>
                      updateElement(selectedElement.id, { text: e.target.value }, false)
                    }
                    onBlur={() => pushHistory(stateRef.current)}
                    className="w-full p-[8px] rounded-[6px] bg-[#0d1117] border border-white/15 text-[12px] text-white resize-y"
                  />

                  <select
                    value={selectedElement.fontFamily}
                    onChange={(e) =>
                      updateElement(
                        selectedElement.id,
                        { fontFamily: e.target.value },
                        true
                      )
                    }
                    className="h-[32px] px-[8px] rounded-[6px] bg-[#0d1117] border border-white/15 text-[12px]"
                  >
                    {FONT_FAMILIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-2 gap-[8px]">
                    <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                      {t('editor_font_size', 'Boyut')}
                      <input
                        type="number"
                        min={10}
                        max={300}
                        value={selectedElement.fontSize}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { fontSize: clampNum(Number(e.target.value) || 24, 10, 300) },
                            true
                          )
                        }
                        className="h-[30px] px-[6px] rounded-[6px] bg-[#0d1117] border border-white/15 text-[12px] text-white"
                      />
                    </label>
                    <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                      {t('editor_color', 'Renk')}
                      <input
                        type="color"
                        value={selectedElement.color}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { color: e.target.value },
                            false
                          )
                        }
                        onBlur={() => pushHistory(stateRef.current)}
                        className="w-full h-[30px] rounded-[6px] bg-[#0d1117] border border-white/15 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="flex gap-[4px]">
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(
                          selectedElement.id,
                          {
                            fontWeight:
                              selectedElement.fontWeight === '700' ||
                              selectedElement.fontWeight === '800'
                                ? '400'
                                : '800',
                          },
                          true
                        )
                      }
                      className={clsx(
                        'flex-1 h-[30px] rounded-[6px] text-[12px] font-[700]',
                        selectedElement.fontWeight === '700' ||
                          selectedElement.fontWeight === '800'
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-white/5 text-white/80'
                      )}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(
                          selectedElement.id,
                          {
                            fontStyle:
                              selectedElement.fontStyle === 'italic'
                                ? 'normal'
                                : 'italic',
                          },
                          true
                        )
                      }
                      className={clsx(
                        'flex-1 h-[30px] rounded-[6px] text-[12px] italic',
                        selectedElement.fontStyle === 'italic'
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-white/5 text-white/80'
                      )}
                    >
                      I
                    </button>
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() =>
                          updateElement(selectedElement.id, { align }, true)
                        }
                        className={clsx(
                          'flex-1 h-[30px] rounded-[6px] text-[11px]',
                          selectedElement.align === align
                            ? 'bg-emerald-500/25 text-emerald-300'
                            : 'bg-white/5 text-white/80'
                        )}
                      >
                        {align === 'left' ? '◧' : align === 'center' ? '◫' : '◨'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-[8px]">
                    <label className="flex items-center gap-[6px] text-[11px] text-white/75 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!selectedElement.backgroundColor}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            e.target.checked
                              ? {
                                  backgroundColor: '#10b981',
                                  padding: 16,
                                  borderRadius: 16,
                                }
                              : { backgroundColor: undefined },
                            true
                          )
                        }
                      />
                      {t('editor_text_badge_bg', 'Arka Plan Kutusu')}
                    </label>
                    {selectedElement.backgroundColor && (
                      <input
                        type="color"
                        value={selectedElement.backgroundColor}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { backgroundColor: e.target.value },
                            false
                          )
                        }
                        onBlur={() => pushHistory(stateRef.current)}
                        className="w-[34px] h-[24px] rounded bg-transparent border border-white/20"
                      />
                    )}
                  </div>
                </>
              )}

              {selectedElement.kind === 'shape' && (
                <>
                  <div className="grid grid-cols-2 gap-[8px]">
                    <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                      {t('editor_fill', 'Dolgu')}
                      <input
                        type="color"
                        value={selectedElement.fill || '#10b981'}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { fill: e.target.value },
                            false
                          )
                        }
                        onBlur={() => pushHistory(stateRef.current)}
                        className="w-full h-[30px] rounded-[6px] bg-[#0d1117] border border-white/15"
                      />
                    </label>
                    <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                      {t('editor_stroke', 'Kenarlık')}
                      <input
                        type="color"
                        value={selectedElement.stroke || '#ffffff'}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              stroke: e.target.value,
                              strokeWidth: selectedElement.strokeWidth || 3,
                            },
                            false
                          )
                        }
                        onBlur={() => pushHistory(stateRef.current)}
                        className="w-full h-[30px] rounded-[6px] bg-[#0d1117] border border-white/15"
                      />
                    </label>
                  </div>

                  <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                    <span>
                      {t('editor_stroke_width', 'Kenarlık Kalınlığı')}:{' '}
                      {selectedElement.strokeWidth}px
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={selectedElement.strokeWidth}
                      onChange={(e) =>
                        updateElement(
                          selectedElement.id,
                          { strokeWidth: Number(e.target.value) },
                          false
                        )
                      }
                      onMouseUp={() => pushHistory(stateRef.current)}
                    />
                  </label>

                  {(selectedElement.shape === 'rect' ||
                    selectedElement.shape === 'rounded') && (
                    <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                      <span>
                        {t('editor_radius', 'Köşe Yuvarlama')}:{' '}
                        {selectedElement.borderRadius}px
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={120}
                        value={selectedElement.borderRadius}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            { borderRadius: Number(e.target.value) },
                            false
                          )
                        }
                        onMouseUp={() => pushHistory(stateRef.current)}
                      />
                    </label>
                  )}
                </>
              )}

              {selectedElement.kind === 'image' && (
                <>
                  <div className="flex gap-[6px]">
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(
                          selectedElement.id,
                          {
                            x: 0,
                            y: 0,
                            width: state.width,
                            height: state.height,
                            rotation: 0,
                            fit: 'cover',
                          },
                          true
                        )
                      }
                      className="flex-1 h-[30px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[11px]"
                    >
                      {t('editor_fill_canvas', 'Tuvale Yay')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(
                          selectedElement.id,
                          {
                            fit:
                              selectedElement.fit === 'cover' ? 'contain' : 'cover',
                          },
                          true
                        )
                      }
                      className="flex-1 h-[30px] rounded-[6px] bg-white/5 hover:bg-white/10 text-[11px]"
                    >
                      {selectedElement.fit === 'cover' ? 'Cover' : 'Contain'}
                    </button>
                  </div>

                  <label className="text-[11px] text-white/65 flex flex-col gap-[3px]">
                    <span>
                      {t('editor_radius', 'Köşe Yuvarlama')}:{' '}
                      {selectedElement.borderRadius}px
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={selectedElement.borderRadius}
                      onChange={(e) =>
                        updateElement(
                          selectedElement.id,
                          { borderRadius: Number(e.target.value) },
                          false
                        )
                      }
                      onMouseUp={() => pushHistory(stateRef.current)}
                    />
                  </label>

                  <div className="text-[11px] font-[600] text-white/75">
                    {t('editor_filters', 'Filtreler')}
                  </div>
                  <div className="grid grid-cols-3 gap-[4px]">
                    {IMAGE_FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateElement(
                            selectedElement.id,
                            { filters: { ...preset.filters } },
                            true
                          )
                        }
                        className="py-[5px] rounded-[6px] bg-white/5 hover:bg-white/15 text-[10px]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {(
                    [
                      { key: 'brightness', label: t('editor_brightness', 'Parlaklık'), min: 40, max: 180 },
                      { key: 'contrast', label: t('editor_contrast', 'Kontrast'), min: 40, max: 180 },
                      { key: 'saturate', label: t('editor_saturation', 'Doygunluk'), min: 0, max: 200 },
                      { key: 'blur', label: t('editor_blur', 'Bulanıklık'), min: 0, max: 12 },
                    ] as const
                  ).map((slider) => (
                    <label
                      key={slider.key}
                      className="text-[11px] text-white/65 flex flex-col gap-[2px]"
                    >
                      <span>
                        {slider.label}: {selectedElement.filters[slider.key]}
                      </span>
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        value={selectedElement.filters[slider.key]}
                        onChange={(e) =>
                          updateElement(
                            selectedElement.id,
                            {
                              filters: {
                                ...selectedElement.filters,
                                [slider.key]: Number(e.target.value),
                              },
                            },
                            false
                          )
                        }
                        onMouseUp={() => pushHistory(stateRef.current)}
                      />
                    </label>
                  ))}
                </>
              )}

              {/* Common Opacity / Rotation / Shadow Controls */}
              <div className="border-t border-white/10 pt-[10px] flex flex-col gap-[8px]">
                <label className="text-[11px] text-white/65 flex flex-col gap-[2px]">
                  <span>
                    {t('editor_opacity', 'Opaklık')}:{' '}
                    {Math.round(selectedElement.opacity * 100)}%
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(selectedElement.opacity * 100)}
                    onChange={(e) =>
                      updateElement(
                        selectedElement.id,
                        { opacity: Number(e.target.value) / 100 },
                        false
                      )
                    }
                    onMouseUp={() => pushHistory(stateRef.current)}
                  />
                </label>

                <label className="text-[11px] text-white/65 flex flex-col gap-[2px]">
                  <span>
                    {t('editor_rotation', 'Döndürme')}: {selectedElement.rotation}°
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={selectedElement.rotation}
                    onChange={(e) =>
                      updateElement(
                        selectedElement.id,
                        { rotation: Number(e.target.value) },
                        false
                      )
                    }
                    onMouseUp={() => pushHistory(stateRef.current)}
                  />
                </label>

                {selectedElement.kind !== 'image' && (
                  <label className="flex items-center gap-[6px] text-[11px] text-white/75 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!selectedElement.shadow}
                      onChange={(e) =>
                        updateElement(
                          selectedElement.id,
                          { shadow: e.target.checked },
                          true
                        )
                      }
                    />
                    {t('editor_shadow', 'Gölge')}
                  </label>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
