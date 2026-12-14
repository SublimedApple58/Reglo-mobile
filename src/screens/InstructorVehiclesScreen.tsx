import React from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { EmptyState } from '../components/v2';
import { V2 } from '../theme/v2';
import { VehiclesScreen } from './VehiclesScreen';
import { useSession } from '../context/SessionContext';

export const InstructorVehiclesScreen = () => {
  const { instructorId } = useSession();

  if (!instructorId) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <EmptyState title="Profilo istruttore mancante" />
      </View>
    );
  }

  return <VehiclesScreen />;
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg, justifyContent: 'center' },
});
