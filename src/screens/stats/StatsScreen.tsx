import { Feather } from '@expo/vector-icons';

import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';

export function StatsScreen() {
  return (
    <Screen>
      <ScreenHeader title="Stats" />
      <EmptyState
        renderIcon={(props) => <Feather name="trending-up" {...props} />}
        title="No sleep data yet"
        description="Your sleep trends will appear here after a few nights."
      />
    </Screen>
  );
}
