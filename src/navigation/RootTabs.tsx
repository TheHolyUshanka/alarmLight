import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { AlarmScreen } from '@features/alarm/AlarmScreen';
import { LightsScreen } from '@features/lights/LightsScreen';
import { StatsScreen } from '@features/stats/StatsScreen';
import { TabBar } from './TabBar';
import type { RootTabParamList } from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();

export function RootTabs() {
  return (
    <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen
        name="Alarm"
        component={AlarmScreen}
        options={{
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="alarm" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Lights"
        component={LightsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="lightbulb-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Feather name="trending-up" color={color} size={size} /> }}
      />
    </Tab.Navigator>
  );
}
