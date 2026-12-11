import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSession } from '../context/SessionContext';
import { regloApi } from '../services/regloApi';
import { invalidateUserPhoto } from '../services/userPhotos';

/**
 * REG-966 — cambiare la foto profilo dal bollino della fotocamera nella
 * testata: scelta nativa (Scatta / Libreria), caricamento, poi `/me`. La foto
 * parte com'è stata scattata o scelta, senza ritagli nell'app.
 */
export function useProfilePhoto() {
  const { user, refreshMe } = useSession();
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (asset: ImagePicker.ImagePickerAsset) => {
      setUploading(true);
      try {
        await regloApi.uploadProfilePhoto({
          uri: asset.uri,
          name: asset.fileName ?? 'foto-profilo.jpg',
          type: asset.mimeType ?? 'image/jpeg',
        });
        await refreshMe();
        if (user?.id) invalidateUserPhoto(user.id);
      } catch (error) {
        Alert.alert('Upload non riuscito', error instanceof Error ? error.message : 'Riprova tra poco.');
      } finally {
        setUploading(false);
      }
    },
    [refreshMe, user?.id],
  );

  const fromLibrary = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
    if (!result.canceled && result.assets[0]) await upload(result.assets[0]);
  }, [upload]);

  const fromCamera = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Fotocamera non disponibile', 'Concedi il permesso dalle impostazioni.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: false, quality: 1 });
    if (!result.canceled && result.assets[0]) await upload(result.assets[0]);
  }, [upload]);

  const choose = useCallback(() => {
    if (uploading) return;
    Alert.alert('Foto profilo', undefined, [
      { text: 'Scatta una foto', onPress: () => void fromCamera() },
      { text: 'Scegli dalla libreria', onPress: () => void fromLibrary() },
      { text: 'Annulla', style: 'cancel' },
    ]);
  }, [uploading, fromCamera, fromLibrary]);

  return { choose, uploading };
}
