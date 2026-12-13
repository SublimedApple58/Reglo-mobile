import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Bone, Cascade, CascadeItem, ListRow, ListSection, PushPage, SkeletonPulse } from '../components/v2';
import { useProfileRoutes } from '../components/StudentProfileParts';
import { useMyProfileData } from '../hooks/queries/useMyProfileData';
import { regloApi } from '../services/regloApi';
import { V2_TYPE, ab } from '../theme/v2';
import type { PersonalDataPlace, PersonalDataView } from '../types/regloApi';
import { formatDay } from './profileDocs';

const place = (p: PersonalDataPlace | null) => (p ? (p.province ? `${p.name ?? p.code} (${p.province})` : p.name ?? p.code) : null);

function birthLine(f: PersonalDataView['fields'], countryName: string | null): string | null {
  const day = formatDay(f.birthDate);
  const where = f.birthMunicipality
    ? place(f.birthMunicipality)
    : [f.birthForeignPlace, f.birthCountry?.name ?? countryName].filter(Boolean).join(', ') || null;
  if (day && where) return `${day} a ${where}`;
  return day ?? where;
}

function residenceLine(r: PersonalDataView['fields']['residence']): string | null {
  const street = [r.streetType, r.street].filter(Boolean).join(' ');
  const first = [street, r.number].filter(Boolean).join(' ');
  const second = [r.postalCode, place(r.municipality)].filter(Boolean).join(' ');
  return [first, second].filter(Boolean).join(', ') || null;
}

/**
 * REG-966 — «I tuoi dati»: l'anagrafica e cosa hai firmato, in sola lettura.
 * Per cambiarli si passa dalla segreteria. v2 (piano 004 fase 2): pagina
 * spinta come «Informazioni personali» di Airbnb, righe col filo (voce nera,
 * valore grigio sotto), «Firmati» con le righe che aprono il testo nel foglio.
 */
export function ProfileDataScreen() {
  const router = useRouter();
  const routes = useProfileRoutes();
  const { personal, contract, loading } = useMyProfileData();
  const f = personal?.fields ?? null;
  const citizenshipIso = f?.citizenship?.toUpperCase() ?? null;
  const country = useQuery({
    queryKey: ['country-name', citizenshipIso],
    enabled: !!citizenshipIso && citizenshipIso !== 'ITA',
    staleTime: Infinity,
    queryFn: async () =>
      (await regloApi.searchCountries(citizenshipIso!)).stati.find((st) => st.iso3 === citizenshipIso)?.nome ?? null,
  });

  const name = f ? [f.firstName, f.lastName].filter(Boolean).join(' ') || personal?.displayName || null : null;
  const citizenship = !citizenshipIso ? null : citizenshipIso === 'ITA' ? 'Italiana' : country.data ?? citizenshipIso;
  const birth = f ? birthLine(f, null) : null;
  const residence = f ? residenceLine(f.residence) : null;
  const signed = formatDay(contract?.signedAt);
  const docs = contract?.contract?.docs ?? [];
  const hasPrivacy = docs.some((d) => d.kind === 'privacy');

  const rows: Array<{ key: string; label: string; value: string | null }> = [
    { key: 'name', label: 'Nome e cognome', value: name },
    { key: 'tax', label: 'Codice fiscale', value: f?.taxCode ?? null },
    { key: 'birth', label: f?.sex === 'F' ? 'Nata il' : f?.sex === 'M' ? 'Nato il' : 'Data di nascita', value: birth },
    { key: 'citizenship', label: 'Cittadinanza', value: citizenship },
    { key: 'residence', label: 'Residenza', value: residence },
  ];
  const shown = rows.filter((r) => r.value);

  return (
    <PushPage title="I tuoi dati" testID="profile-data-screen">
      {loading && !personal ? (
        <SkeletonPulse>
          <View style={s.skeleton}>
            {[150, 130, 190, 90, 220].map((w, i) => (
              <View key={i} style={s.boneRow}>
                <Bone w={110} h={14} r={7} />
                <Bone w={w} h={12} r={6} />
              </View>
            ))}
          </View>
        </SkeletonPulse>
      ) : (
        <Cascade fast>
          {shown.length ? (
            <CascadeItem index={0}>
              <ListSection style={s.first}>
                {shown.map((r) => (
                  <ListRow key={r.key} label={r.label} subtitle={r.value!} subtitleLines={3} testID={`profile-data-${r.key}`} />
                ))}
              </ListSection>
            </CascadeItem>
          ) : null}
          {contract?.signed ? (
            <CascadeItem index={1}>
              <ListSection title="Firmati">
                <ListRow
                  key="contract"
                  label="Contratto"
                  subtitle={signed ? `Firmato il ${signed}` : 'Firmato'}
                  onPress={docs.length ? () => router.push(routes.contractText as never) : undefined}
                  testID="profile-data-contract"
                />
                {hasPrivacy ? (
                  <ListRow
                    key="privacy"
                    label="Informativa privacy"
                    subtitle={signed ? `Firmata il ${signed}` : 'Firmata'}
                    onPress={() => router.push(routes.contractText as never)}
                    testID="profile-data-privacy"
                  />
                ) : null}
              </ListSection>
            </CascadeItem>
          ) : null}
          <CascadeItem index={2}>
            <Text style={s.note}>Per cambiarli chiedi in segreteria.</Text>
          </CascadeItem>
        </Cascade>
      )}
    </PushPage>
  );
}

const s = StyleSheet.create({
  first: { marginTop: ab(16) },
  skeleton: { marginTop: ab(16) },
  boneRow: { paddingVertical: ab(20), gap: 8 },
  note: { ...V2_TYPE.meta, marginTop: ab(24) },
});
