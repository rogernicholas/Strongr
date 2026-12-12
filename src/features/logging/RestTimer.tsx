import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatClock } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { AppText } from '@/ui';

interface Props {
  /** When the set being rested after was logged (epoch ms). */
  since: number;
  /** Another exercise is open: the gap is a changeover, not rest, so there is nothing to log. */
  changeover: boolean;
  onLog(seconds: number): void;
  /** Draw a thin line after it, before the workout time. */
  divider: boolean;
}

/** After this long the phone was probably put away; the timer hides itself. */
const MAX_SECONDS = 60 * 60;

/**
 * Counts up from the last logged set, inside the workout screen's timer card. The next
 * set of the same exercise saves the rest by itself; Log rest saves it now.
 */
export function RestTimer({ since, changeover, onLog, divider }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, (now - since) / 1000);
  if (seconds > MAX_SECONDS) return null;

  return (
    <>
      <View style={{ flex: 1 }}>
        <AppText variant="label">
          {t(changeover ? 'logging.changeover' : 'logging.rest').toUpperCase()}
        </AppText>
        <AppText
          variant="stat"
          style={{ color: theme.colors.accent, fontVariant: ['tabular-nums'] }}
        >
          {formatClock(seconds)}
        </AppText>
      </View>
      {changeover ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => onLog(seconds)}
          hitSlop={8}
          style={({ pressed }) => ({
            minHeight: 40,
            paddingHorizontal: 16,
            borderRadius: theme.radius.pill,
            justifyContent: 'center',
            backgroundColor: pressed ? theme.colors.surface : theme.colors.raised,
          })}
        >
          <AppText style={{ color: theme.colors.accent, fontWeight: '600' }}>
            {t('logging.logRest')}
          </AppText>
        </Pressable>
      )}
      {divider ? (
        <View
          style={{
            width: 1,
            alignSelf: 'stretch',
            marginHorizontal: 16,
            backgroundColor: theme.colors.subtle,
          }}
        />
      ) : null}
    </>
  );
}
