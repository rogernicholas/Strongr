import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { formatClock } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { AppText } from '@/ui';

interface Props {
  /** When the workout started (epoch ms). */
  since: number;
}

/** Time since the workout started, big at the top right of the workout screen. */
export function WorkoutTimer({ since }: Props) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <View accessibilityLabel={`${t('logging.elapsed')} ${formatClock((now - since) / 1000)}`}>
      <AppText
        style={{ fontSize: 22, lineHeight: 30, fontWeight: '700', fontVariant: ['tabular-nums'] }}
      >
        {formatClock((now - since) / 1000)}
      </AppText>
    </View>
  );
}
