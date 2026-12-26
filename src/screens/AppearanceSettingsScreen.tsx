import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { ToastNotice, ToastTone } from '../components/ToastNotice';
import { Cascade, CascadeItem, PushPage, Segmented, SkSegmented, SkSettingRows, Toggle } from '../components/v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { useSession } from '../context/SessionContext';
import { useAutoscuolaSettings } from '../hooks/queries/useAutoscuolaSettings';
import { queryKeys } from '../hooks/queries/queryKeys';
import { regloApi } from '../services/regloApi';
import { isInstructor, isOwner } from '../utils/roles';
import type {
  AgendaColorCriterion,
  AgendaColorExceptions,
  AgendaColorOverrides,
} from '../types/regloApi';
import {
  AGENDA_COLOR_CRITERIA,
  AGENDA_SWATCHES,
  AUTOMATIC_MARKER_WIDTH,
  DEFAULT_AUTOMATIC_MARKER_COLOR,
  DURATION_COLOR_ENTRIES,
  previewColor,
  entriesForCriterion,
  resolveColorOverride,
  exceptionsForCriterion,
  overrideNamespaceForCriterion,
  resolveAgendaColorConfig,
  vividHex,
} from '../utils/agendaColors';
import { colorPickerStore } from '../stores/colorPickerStore';

const CRITERIA_LABEL: Record<AgendaColorCriterion, string> = {
  durata: 'Durata',
  patente: 'Patente',
};


/**
 * Aspetto agenda — v2 (12/12/2026), pagina spinta (`PushPage`): titolo a
 * sinistra; «Criterio» col selettore v2; i colori come righe con il pallino del
 * colore (dato di prodotto) e la freccia, che aprono il foglio dei colori; le
 * eccezioni e le opzioni come righe con l'interruttore v2; note grigie sotto le
 * sezioni, niente card. Si salva da sola con ritorno indietro se fallisce; la
 * rotella in testata è stata tolta (§4.3).
 */
export const AppearanceSettingsScreen = () => {
  const router = useRouter();
  const { activeCompanyId, autoscuolaRole } = useSession();
  const queryClient = useQueryClient();
  const settingsQ = useAutoscuolaSettings();

  const [criterion, setCriterion] = useState<AgendaColorCriterion>('durata');
  const [overrides, setOverrides] = useState<AgendaColorOverrides>({});
  const [exceptions, setExceptions] = useState<AgendaColorExceptions>({});
  // REG-622: bordo sulle guide a cambio automatico (color null = nero standard).
  const [marker, setMarker] = useState<{ enabled: boolean; color: string | null }>({
    enabled: true,
    color: null,
  });
  // REG-633: nome del veicolo nei blocchi del calendario.
  const [showVehicle, setShowVehicle] = useState(false);
  const [, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);

  // Seed una sola volta dai settings company (poi la UI è la source of truth,
  // con auto-save + rollback su errore).
  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current || !settingsQ.data) return;
    const cfg = resolveAgendaColorConfig(settingsQ.data);
    setCriterion(cfg.criterion);
    setOverrides(cfg.overrides);
    setExceptions(cfg.exceptions);
    setMarker(cfg.automaticMarker);
    setShowVehicle(settingsQ.data.agendaShowVehicle === true);
    seededRef.current = true;
  }, [settingsQ.data]);

  const persist = useCallback(
    async (next: { criterion: AgendaColorCriterion; overrides: AgendaColorOverrides; exceptions: AgendaColorExceptions }) => {
      setSaving(true);
      try {
        const updated = await regloApi.updateAgendaColorSettings({
          agendaColorCriterion: next.criterion,
          agendaColorOverrides: next.overrides,
          agendaColorExceptions: next.exceptions,
        });
        // Fusione col GET: la PATCH non ridà i campi di sola lettura (REG-1005 `examKinds`).
        queryClient.setQueryData(queryKeys.autoscuolaSettings(activeCompanyId), (prev: object | undefined) => ({ ...(prev ?? {}), ...(updated ?? {}) }));
      } catch {
        setToast({ text: 'Errore nel salvataggio', tone: 'danger' });
        const cfg = resolveAgendaColorConfig(settingsQ.data);
        setCriterion(cfg.criterion);
        setOverrides(cfg.overrides);
        setExceptions(cfg.exceptions);
      } finally {
        setSaving(false);
      }
    },
    [activeCompanyId, queryClient, settingsQ.data],
  );

  const apply = useCallback(
    (partial: Partial<{ criterion: AgendaColorCriterion; overrides: AgendaColorOverrides; exceptions: AgendaColorExceptions }>) => {
      const next = { criterion, overrides, exceptions, ...partial };
      setCriterion(next.criterion);
      setOverrides(next.overrides);
      setExceptions(next.exceptions);
      persist(next);
    },
    [criterion, overrides, exceptions, persist],
  );

  const applyMarker = useCallback(
    async (next: { enabled: boolean; color: string | null }) => {
      setMarker(next);
      setSaving(true);
      try {
        const updated = await regloApi.updateAgendaColorSettings({
          automaticLessonMarker: next.enabled,
          automaticLessonMarkerColor: next.color,
        });
        // Fusione col GET: la PATCH non ridà i campi di sola lettura (REG-1005 `examKinds`).
        queryClient.setQueryData(queryKeys.autoscuolaSettings(activeCompanyId), (prev: object | undefined) => ({ ...(prev ?? {}), ...(updated ?? {}) }));
      } catch {
        setToast({ text: 'Errore nel salvataggio', tone: 'danger' });
        setMarker(resolveAgendaColorConfig(settingsQ.data).automaticMarker);
      } finally {
        setSaving(false);
      }
    },
    [activeCompanyId, queryClient, settingsQ.data],
  );

  const applyShowVehicle = useCallback(
    async (next: boolean) => {
      setShowVehicle(next);
      setSaving(true);
      try {
        const updated = await regloApi.updateAgendaColorSettings({ agendaShowVehicle: next });
        // Fusione col GET: la PATCH non ridà i campi di sola lettura (REG-1005 `examKinds`).
        queryClient.setQueryData(queryKeys.autoscuolaSettings(activeCompanyId), (prev: object | undefined) => ({ ...(prev ?? {}), ...(updated ?? {}) }));
      } catch {
        setToast({ text: 'Errore nel salvataggio', tone: 'danger' });
        setShowVehicle(settingsQ.data?.agendaShowVehicle === true);
      } finally {
        setSaving(false);
      }
    },
    [activeCompanyId, queryClient, settingsQ.data],
  );

  const openMarkerPicker = () => {
    colorPickerStore.set({
      title: 'Colore del bordo',
      currentHex: marker.color,
      swatches: AGENDA_SWATCHES,
      resetLabel: 'Nero (standard)',
      resetHex: DEFAULT_AUTOMATIC_MARKER_COLOR,
      onSelect: (hex) => applyMarker({ enabled: true, color: hex ? hex.toUpperCase() : null }),
    });
    router.push('/(tabs)/more/color-picker');
  };

  const setEntryOverride = useCallback(
    (key: string, hex: string | null) => {
      const nsp = overrideNamespaceForCriterion(criterion);
      const nsMap = { ...(overrides[nsp] ?? {}) };
      if (hex) nsMap[key] = hex.toUpperCase();
      else delete nsMap[key];
      apply({ overrides: { ...overrides, [nsp]: nsMap } });
    },
    [criterion, overrides, apply],
  );

  const setExceptionOverride = useCallback(
    (key: string, hex: string | null) => {
      const ecc = { ...(overrides.eccezioni ?? {}) };
      if (hex) ecc[key] = hex.toUpperCase();
      else delete ecc[key];
      apply({ overrides: { ...overrides, eccezioni: ecc } });
    },
    [overrides, apply],
  );

  const openEntryPicker = (label: string, key: string) => {
    const nsp = overrideNamespaceForCriterion(criterion);
    colorPickerStore.set({
      title: label,
      currentHex: overrides[nsp]?.[key] ?? null,
      swatches: AGENDA_SWATCHES,
      onSelect: (hex) => setEntryOverride(key, hex),
    });
    router.push('/(tabs)/more/color-picker');
  };

  const openExceptionPicker = (label: string, key: string) => {
    colorPickerStore.set({
      title: label,
      currentHex: overrides.eccezioni?.[key] ?? null,
      swatches: AGENDA_SWATCHES,
      onSelect: (hex) => setExceptionOverride(key, hex),
    });
    router.push('/(tabs)/more/color-picker');
  };

  const entries = useMemo(() => entriesForCriterion(criterion), [criterion]);
  const activeExceptions = useMemo(() => exceptionsForCriterion(criterion), [criterion]);
  const activeExcCount = useMemo(
    () => activeExceptions.filter((e) => exceptions[e.key] ?? e.defaultEnabled).length,
    [activeExceptions, exceptions],
  );
  const ns = overrideNamespaceForCriterion(criterion);

  const canEdit = isOwner(autoscuolaRole) || isInstructor(autoscuolaRole);
  const loading = settingsQ.isLoading && !settingsQ.data;
  // Piano 006 punto 4: dalla cache persistita entrata breve, senza skeleton.
  const cachedAtMount = useRef(!!settingsQ.data).current;
  const markerName = marker.color
    ? (AGENDA_SWATCHES.find((sw) => sw.hex === marker.color)?.name ?? 'Personalizzato')
    : 'Nero';

  return (
    <>
      <PushPage title="Aspetto agenda" testID="appearance">
        {!canEdit ? (
          <Text style={s.lead}>Riservato allo staff dell'autoscuola.</Text>
        ) : (
          // Piano 013: ossi con l'impalcatura vera (criterio, colori, interruttori) dal primo fotogramma, anche
          // sopra le impostazioni in cache; poi una dissolvenza di 200 ms.
          <Cascade fast={cachedAtMount} pending={loading}>
            <CascadeItem index={0} bones={<SkSegmented top={ab(28)} />}>
            {!loading ? (
            <>
            <Text style={s.section}>Criterio</Text>
            <Segmented
              options={AGENDA_COLOR_CRITERIA.map((c) => ({ value: c, label: CRITERIA_LABEL[c] }))}
              value={criterion}
              onChange={(c) => { if (c !== criterion) apply({ criterion: c }); }}
              testID="appearance-criterion"
            />
            </>
            ) : null}
            </CascadeItem>

            <CascadeItem index={1} bones={<SkSettingRows n={loading ? 4 : entries.length} top={ab(28)} />}>
            {!loading ? (
            <>
            <Text style={s.section}>Colori</Text>
            {entries.map((e) => (
              <Pressable
                key={e.key}
                onPress={() => openEntryPicker(e.label, e.key)}
                style={({ pressed }) => [s.row, pressed && s.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Colore di ${e.label}`}
              >
                <Text style={s.rowLabel}>{e.label}</Text>
                <Swatch color={vividHex(e, resolveColorOverride(e, overrides[ns]))} />
                <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
              </Pressable>
            ))}
            </>
            ) : null}
            </CascadeItem>

            <CascadeItem index={2}>
            {!loading && activeExceptions.length > 0 ? (
              <>
                <View style={s.head}>
                  <Text style={s.sectionInline}>Eccezioni</Text>
                  {activeExcCount > 0 ? (
                    <Text style={s.count}>{activeExcCount === 1 ? '1 attiva' : `${activeExcCount} attive`}</Text>
                  ) : null}
                </View>
                {activeExceptions.map((exc) => {
                  const on = exceptions[exc.key] ?? exc.defaultEnabled;
                  return (
                    <ToggleRow
                      key={exc.key}
                      title={exc.label}
                      value={on}
                      onValueChange={(v) => apply({ exceptions: { ...exceptions, [exc.key]: v } })}
                      accessory={
                        on ? (
                          <Pressable
                            onPress={() => openExceptionPicker(exc.label, exc.key)}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Colore di ${exc.label}`}
                          >
                            <Swatch color={vividHex(exc.entry, overrides.eccezioni?.[exc.key])} />
                          </Pressable>
                        ) : null
                      }
                    />
                  );
                })}
              </>
            ) : null}
            </CascadeItem>

            <CascadeItem
              index={3}
              bones={
                <View>
                  <SkSettingRows n={1} top={ab(28)} trailing="toggle" sub />
                  <SkSettingRows n={1} top={ab(28)} trailing="toggle" sub />
                </View>
              }
            >
            {!loading ? (
            <>
            {/* ── Guide automatiche (REG-622): bordo, non colore ── */}
            <Text style={s.section}>Guide automatiche</Text>
            <ToggleRow
              title="Contrassegna le guide con mezzi automatici"
              subtitle="Un bordo colorato; la guida tiene il suo colore."
              value={marker.enabled}
              onValueChange={(v) => applyMarker({ ...marker, enabled: v })}
            />
            {marker.enabled ? (
              <Pressable
                onPress={openMarkerPicker}
                style={({ pressed }) => [s.row, pressed && s.pressed]}
                accessibilityRole="button"
              >
                <View style={s.texts}>
                  <Text style={s.rowLabel}>Colore del bordo</Text>
                  <Text style={s.rowSub}>{markerName}</Text>
                </View>
                <View
                  style={[
                    s.markerPreview,
                    {
                      backgroundColor: previewColor(DURATION_COLOR_ENTRIES[2], overrides.durata?.[DURATION_COLOR_ENTRIES[2].key]),
                      borderColor: marker.color ?? DEFAULT_AUTOMATIC_MARKER_COLOR,
                    },
                  ]}
                />
                <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
              </Pressable>
            ) : null}

            {/* ── Veicolo nei blocchi (REG-633), solo col modulo veicoli ── */}
            {settingsQ.data?.vehiclesEnabled !== false ? (
              <>
                <Text style={s.section}>Veicolo</Text>
                <ToggleRow
                  title="Mostra il veicolo nei blocchi delle guide"
                  subtitle="Sotto il nome dell'allievo, nel calendario e sul web."
                  value={showVehicle}
                  onValueChange={applyShowVehicle}
                />
              </>
            ) : null}
            </>
            ) : null}
            </CascadeItem>
          </Cascade>
        )}
      </PushPage>
      <ToastNotice message={toast?.text ?? null} tone={toast?.tone} onHide={() => setToast(null)} />
    </>
  );
};

/** Pallino del colore di una voce (dato di prodotto, non decorazione). */
const Swatch = ({ color }: { color: string }) => <View style={[s.dot, { backgroundColor: color }]} />;

/**
 * Riga con interruttore dentro una lista v2: il titolo va a capo (non
 * tronca), `accessory` sta prima dell'interruttore. Il separatore lo passa
 * la lista (`divider`).
 */
function ToggleRow({
  title,
  subtitle,
  value,
  onValueChange,
  accessory,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  accessory?: React.ReactNode;
}) {
  return (
    <View style={s.toggleRow}>
      <View style={s.texts}>
        <Text style={s.rowLabel}>{title}</Text>
        {subtitle ? <Text style={s.rowSub}>{subtitle}</Text> : null}
      </View>
      {accessory}
      <Toggle value={value} onChange={onValueChange} label={title} />
    </View>
  );
}

const s = StyleSheet.create({
  lead: { ...V2_TYPE.callout, marginTop: ab(16) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(8) },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: ab(28), marginBottom: ab(8) },
  sectionInline: { ...V2_TYPE.sectionTitle },
  count: { ...V2_TYPE.meta },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: ab(56), paddingVertical: ab(8) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  rowLabel: { ...V2_TYPE.body, flex: 1, minWidth: 0 },
  rowSub: { ...V2_TYPE.meta, marginTop: 2 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.12)' },
  // Mini blocco guida col bordo: anteprima a colpo d'occhio di come appare in agenda.
  markerPreview: { width: 34, height: 24, borderRadius: 7, borderWidth: AUTOMATIC_MARKER_WIDTH },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: ab(56), paddingVertical: ab(8) },
});
