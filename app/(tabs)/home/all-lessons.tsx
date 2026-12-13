import React, { useEffect, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { LessonsOverview } from '../../../src/components/LessonsOverview';
import { allLessonsStore } from '../../../src/stores/allLessonsStore';

/** «Le tue guide» dalla home: stesso foglio v2 (X compresa) del Profilo, con le programmate già pronte. */
export default function AllLessonsScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(allLessonsStore.subscribe, allLessonsStore.get);

  useEffect(() => {
    return () => { allLessonsStore.clear(); };
  }, []);

  if (!data) return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;

  const { lessons, studentId, onOpenDetail } = data;

  return (
    <LessonsOverview
      studentId={studentId}
      seededUpcoming={lessons}
      onOpenDetail={(lesson) => {
        router.back();
        setTimeout(() => onOpenDetail(lesson), 350);
      }}
    />
  );
}
