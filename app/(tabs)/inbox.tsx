import { View } from 'react-native';
import { NotificationInboxScreen } from '../../src/screens/NotificationInboxScreen';
import { useTabRootPadding } from '../../src/components/tabBarSpace';
import { TabSceneInsets } from '../../src/components/TabSceneInsets';

export default function InboxTab() {
  // REG-800: con la barra nativa di iOS lo spazio in fondo lo tiene la tab.
  const pad = useTabRootPadding('inbox');
  return (
    <TabSceneInsets>
      {/* Bianco anche nello spazio della barra: senza, lì si vedeva il grigio della tab nativa (fascia dietro il vetro). */}
      <View style={{ flex: 1, paddingBottom: pad, backgroundColor: '#FFFFFF' }}>
        <NotificationInboxScreen asTab />
      </View>
    </TabSceneInsets>
  );
}
