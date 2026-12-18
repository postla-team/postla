import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { TranslationKey } from '@/i18n/translations';
import { formatDayDate } from '@/i18n/date';
import { postlaApi } from '@/api/client';
import { CustomSpecialDay } from '@/api/types';
import {
  resolveSpecialDayCountries,
  SPECIAL_DAY_COUNTRIES,
  SPECIAL_DAY_COUNTRY_NONE,
} from '@/hooks/useSpecialDays';

const COUNTRY_OPTIONS: Array<{ value: string; label: TranslationKey }> = [
  ...SPECIAL_DAY_COUNTRIES.map((code) => ({
    value: code,
    label: `special_day_country_${code.toLowerCase()}` as TranslationKey,
  })),
  { value: SPECIAL_DAY_COUNTRY_NONE, label: 'special_day_country_none' },
];

// matches the server's limit on the name
const NAME_MAX_LENGTH = 60;

export default function SpecialDaysScreen() {
  const { colors } = useTheme();
  const { language, t } = useI18n();
  const router = useRouter();

  const [country, setCountry] = useState<string | null>(null);
  const [customDays, setCustomDays] = useState<CustomSpecialDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingCountry, setSavingCountry] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState(() => dayjs().startOf('day').toDate());
  const [repeatYearly, setRepeatYearly] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const [saved, own] = await Promise.all([
          postlaApi.getSpecialDayCountries(),
          postlaApi.getCustomSpecialDays(),
        ]);
        // same rule as the calendar: no saved country means the language decides
        setCountry(
          resolveSpecialDayCountries(saved, language)[0] ||
            SPECIAL_DAY_COUNTRY_NONE
        );
        setCustomDays(own);
      } catch (err: any) {
        Alert.alert(t('app_name'), err?.message || t('error_generic'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [language, t]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const handleCountry = async (value: string) => {
    if (value === country || savingCountry) {
      return;
    }
    const previous = country;
    setCountry(value);
    setSavingCountry(true);
    try {
      await postlaApi.updateSpecialDayCountries([value]);
    } catch {
      setCountry(previous);
      Alert.alert(t('app_name'), t('special_days_update_failed'));
    } finally {
      setSavingCountry(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDate(dayjs().startOf('day').toDate());
    setRepeatYearly(false);
    setPickerOpen(false);
    setFormOpen(false);
  };

  const handleDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setPickerOpen(false);
    }
    if (event.type === 'dismissed' || !selected) {
      return;
    }
    setDate(selected);
  };

  const handleAdd = async () => {
    const trimmed = name.trim();
    if (!trimmed || adding) {
      return;
    }
    setAdding(true);
    try {
      const created = await postlaApi.createCustomSpecialDay({
        name: trimmed,
        date: dayjs(date).format('YYYY-MM-DD'),
        repeatYearly,
      });
      setCustomDays((prev) =>
        [...prev, created].sort((a, b) => a.date.localeCompare(b.date))
      );
      resetForm();
    } catch {
      Alert.alert(t('app_name'), t('special_days_custom_add_failed'));
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = (day: CustomSpecialDay) => {
    Alert.alert(day.name, t('special_days_custom_delete_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await postlaApi.deleteCustomSpecialDay(day.id);
            setCustomDays((prev) => prev.filter((item) => item.id !== day.id));
          } catch {
            Alert.alert(t('app_name'), t('special_days_custom_delete_failed'));
          }
        },
      },
    ]);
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
          {t('special_days_settings')}
        </Text>
      </View>

      {loading && !refreshing ? (
        <ActivityIndicator
          size="small"
          color={colors.accent}
          style={{ marginTop: 28 }}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={colors.accent}
            />
          }
        >
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
            {t('special_days_country')}
          </Text>
          <Text style={[styles.description, { color: colors.textMuted }]}>
            {t('special_days_country_description')}
          </Text>
          <View
            style={[
              styles.segmentGroup,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {COUNTRY_OPTIONS.map((option) => {
              const active = country === option.value;
              return (
                <Pressable
                  key={option.value}
                  disabled={savingCountry}
                  onPress={() => handleCountry(option.value)}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? '#FFFFFF' : colors.textMuted },
                    ]}
                  >
                    {t(option.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
            {t('special_days_custom_title')}
          </Text>
          <Text style={[styles.description, { color: colors.textMuted }]}>
            {t('special_days_custom_description')}
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {customDays.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {t('special_days_custom_empty')}
              </Text>
            ) : (
              customDays.map((day, idx) => (
                <React.Fragment key={day.id}>
                  {idx > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  ) : null}
                  <View style={styles.dayRow}>
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[styles.dayName, { color: colors.text }]}
                      >
                        {day.name}
                      </Text>
                      <Text style={[styles.dayMeta, { color: colors.textMuted }]}>
                        {formatDayDate(day.date, language)}
                        {day.repeatYearly
                          ? ` · ${t('special_days_custom_every_year')}`
                          : ''}
                      </Text>
                    </View>
                    <Pressable onPress={() => handleDelete(day)} hitSlop={10}>
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                </React.Fragment>
              ))
            )}
          </View>

          {formOpen ? (
            <View
              style={[
                styles.card,
                styles.form,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.formTitle, { color: colors.text }]}>
                {t('special_days_custom_add_title')}
              </Text>

              <Text style={[styles.label, { color: colors.textMuted }]}>
                {t('special_days_custom_name')}
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                maxLength={NAME_MAX_LENGTH}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceAlt,
                  },
                ]}
              />

              <Text style={[styles.label, { color: colors.textMuted }]}>
                {t('special_days_custom_date')}
              </Text>
              <Pressable
                onPress={() => setPickerOpen((open) => !open)}
                style={[
                  styles.input,
                  styles.dateInput,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceAlt,
                  },
                ]}
              >
                <Ionicons name="calendar-outline" size={16} color={colors.textMuted} />
                <Text style={{ color: colors.text, fontSize: 14 }}>
                  {formatDayDate(dayjs(date).format('YYYY-MM-DD'), language)}
                </Text>
              </Pressable>
              {pickerOpen ? (
                <DateTimePicker
                  value={date}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleDateChange}
                />
              ) : null}

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {t('special_days_custom_repeat')}
                </Text>
                <Switch
                  value={repeatYearly}
                  onValueChange={setRepeatYearly}
                  trackColor={{ true: colors.primary, false: colors.border }}
                />
              </View>

              <View style={styles.formActions}>
                <Pressable
                  onPress={resetForm}
                  style={[
                    styles.formBtn,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.formBtnText, { color: colors.text }]}>
                    {t('cancel')}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!name.trim() || adding}
                  onPress={handleAdd}
                  style={[
                    styles.formBtn,
                    {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                      opacity: !name.trim() || adding ? 0.5 : 1,
                    },
                  ]}
                >
                  {adding ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.formBtnText, { color: '#FFFFFF' }]}>
                      {t('save')}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setFormOpen(true)}
              style={[
                styles.addBtn,
                { backgroundColor: colors.badgeBg, borderColor: colors.primary },
              ]}
            >
              <Ionicons name="add" size={18} color={colors.badgeText} />
              <Text style={[styles.addBtnText, { color: colors.badgeText }]}>
                {t('special_days_custom_add')}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      )}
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
  scroll: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 36 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 18,
    marginBottom: 4,
  },
  description: { fontSize: 12.5, lineHeight: 18, marginBottom: 10 },
  segmentGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: '600' },
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  emptyText: { fontSize: 13.5 },
  divider: { height: 1, marginVertical: 10 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dayName: { fontSize: 14.5, fontWeight: '600' },
  dayMeta: { fontSize: 12.5, marginTop: 2 },
  form: { marginTop: 12 },
  formTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  label: { fontSize: 12.5, fontWeight: '600', marginTop: 10, marginBottom: 6 },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  dateInput: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  switchLabel: { fontSize: 14, fontWeight: '600' },
  formActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  formBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formBtnText: { fontSize: 14, fontWeight: '700' },
  addBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addBtnText: { fontSize: 14, fontWeight: '700' },
});
