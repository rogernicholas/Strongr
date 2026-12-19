import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { StatsDetail } from '@/features/progress';

import type { RootStackParamList } from './navigation';

export function StatsDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'StatsDetail'>) {
  return (
    <StatsDetail
      target={route.params.target}
      onBack={() => navigation.goBack()}
      onOpenWorkout={(workoutId) => navigation.navigate('LogWorkout', { workoutId, mode: 'edit' })}
    />
  );
}
