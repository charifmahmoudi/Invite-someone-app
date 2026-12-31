import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/app-icon';
import { palette, radius, spacing, typography } from '@/constants/theme';

export function MeetingGuidance({ context }: { context: 'activity' | 'invitations' }) {
  return (
    <View style={styles.note} testID={`${context}-safety-guidance`}>
      <AppIcon name="shield" color={palette.forest} size={22} />
      <View style={styles.copy}>
        {context === 'activity' ? (
          <Text style={styles.title}>A comfortable first meeting</Text>
        ) : null}
        <Text style={styles.body}>
          Meet in public. Tell someone where you’re going and keep your own transport options.
          You can leave whenever you want.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.forestSoft,
    padding: spacing.lg,
  },
  copy: { flex: 1, gap: 3 },
  title: { ...typography.bodyStrong, color: palette.forest },
  body: { ...typography.small, color: palette.forest },
});
