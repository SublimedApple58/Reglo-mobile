import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { V2 } from '../../theme/v2';

/**
 * Testata nativa v2: titolo grande di iOS che collassa scorrendo, colori v2
 * (`#222`, pesi 600), niente linea sotto il titolo grande. Collassa SOLO con
 * `headerTransparent` (con `headerStyle` opaco resta ferma); il contenuto usa
 * `contentInsetAdjustmentBehavior="automatic"`.
 */
export const V2_NATIVE_HEADER: NativeStackNavigationOptions = {
  headerShown: true,
  headerLargeTitle: true,
  headerTransparent: true,
  headerLargeTitleShadowVisible: false,
  headerShadowVisible: false,
  headerLargeTitleStyle: { fontWeight: '600', color: V2.ink },
  headerTitleStyle: { fontWeight: '600', color: V2.ink },
  headerTintColor: V2.ink,
  headerBackButtonDisplayMode: 'minimal',
};
