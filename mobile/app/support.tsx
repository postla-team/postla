import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { postlaApi } from '@/api/client';

// the address the web support form shows
const SUPPORT_EMAIL = 'support@usepostla.com';

// the server's limits on POST /user/support
const SUBJECT_MAX_LENGTH = 150;
const MESSAGE_MAX_LENGTH = 5000;

export default function SupportScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const router = useRouter();

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const canSend = subject.trim().length > 0 && message.trim().length > 0 && !sending;

  const handleSend = async () => {
    if (!canSend) {
      return;
    }
    setSending(true);
    try {
      const res = await postlaApi.sendSupportMessage(subject.trim(), message.trim());
      if (!res?.sent) {
        Alert.alert(t('app_name'), t('support_send_failed'));
        return;
      }
      Alert.alert(t('app_name'), t('support_message_sent'));
      setSubject('');
      setMessage('');
      router.back();
    } catch {
      Alert.alert(t('app_name'), t('support_send_failed'));
    } finally {
      setSending(false);
    }
  };

  const inputColors = {
    color: colors.text,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={[
            styles.backBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('support_title')}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.label, { color: colors.textMuted }]}>
            {t('support_subject')}
          </Text>
          <TextInput
            value={subject}
            onChangeText={setSubject}
            maxLength={SUBJECT_MAX_LENGTH}
            style={[styles.input, inputColors]}
            placeholderTextColor={colors.textMuted}
          />

          <Text style={[styles.label, { color: colors.textMuted }]}>
            {t('support_message')}
          </Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            maxLength={MESSAGE_MAX_LENGTH}
            multiline
            textAlignVertical="top"
            style={[styles.input, styles.textArea, inputColors]}
            placeholderTextColor={colors.textMuted}
          />

          <Pressable
            disabled={!canSend}
            onPress={handleSend}
            style={[
              styles.sendBtn,
              { backgroundColor: colors.primary, opacity: canSend ? 1 : 0.5 },
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="send" size={16} color="#FFFFFF" />
                <Text style={styles.sendText}>{t('support_send')}</Text>
              </>
            )}
          </Pressable>

          <View style={styles.emailRow}>
            <Text style={[styles.emailHint, { color: colors.textMuted }]}>
              {t('support_or_email')}
            </Text>
            <Pressable
              onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {})}
              hitSlop={6}
            >
              <Text style={[styles.emailLink, { color: colors.accent }]}>
                {SUPPORT_EMAIL}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 19, fontWeight: '700' },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36 },
  label: { fontSize: 12.5, fontWeight: '600', marginTop: 14, marginBottom: 6 },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textArea: { minHeight: 160 },
  sendBtn: {
    marginTop: 18,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  emailRow: { marginTop: 18, alignItems: 'center', gap: 4 },
  emailHint: { fontSize: 12.5 },
  emailLink: { fontSize: 13.5, fontWeight: '700' },
});
