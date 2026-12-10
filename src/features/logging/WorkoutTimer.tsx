import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { formatClock } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { AppText } from '@/ui';

interface Props {
  /** When the workout started (epoch ms). */
  since: number;
}

/** Time since the workout started, shown at the right of the rest timer. */
export function WorkoutTimer({ since }: Props) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <View
      accessibilityLabel={`${t('logging.elapsed')} ${formatClock((now - since) / 1000)}`}
      style={{ alignItems: 'flex-end', justifyContent: 'center', minHeight: 44 }}
    >
      <AppText variant="label">{t('logging.elapsed').toUpperCase()}</AppText>
      <AppText style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>
        {formatClock((now - since) / 1000)}
      </AppText>
    </View>
  );
}
