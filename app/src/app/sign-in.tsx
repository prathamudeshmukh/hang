import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authSession, unclaimedCount } from '@/auth/appSession';
import { useAuth } from '@/auth/useAuth';
import { useLiveQuery } from '@/home/useLiveQuery';
import { Salon, useSalonEntrance } from '@/signIn/Salon';
import { signInTagline } from '@/signIn/signInCopy';
import { HangMark } from '@/theme/HangMark.tsx';
import { Pill } from '@/theme/Pill';
import { NameText, NoteText } from '@/theme/Text';
import { makeStyles } from '@/theme/theme';
import { SALON_WALL } from '@/theme/tokens';
import { FONT_FILE } from '@/theme/typeScale';

type Attempt = { readonly kind: 'idle' } | { readonly kind: 'busy' } | { readonly kind: 'failed'; readonly message: string };

const useStyles = makeStyles(({ scheme }) => ({
  wall: { flex: 1, backgroundColor: SALON_WALL[scheme] },
  content: { flexGrow: 1, alignItems: 'center' },
  details: { paddingHorizontal: 24, width: '100%', maxWidth: 520, flexGrow: 1 },
  title: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  name: { flexShrink: 1, fontSize: 72, lineHeight: 80, letterSpacing: -4 },
  mark: { marginTop: 10 },
  tagline: { fontFamily: FONT_FILE.displayItalicBook, fontSize: 21, lineHeight: 26 },
  spacer: { flexGrow: 1, minHeight: 20 },
  error: { marginBottom: 16 },
}));

/**
 * The router shows this route under the splash while the stored session is still restoring, when the database
 * may still be migrating. Only a settled, signed-out session gets the wall, which reads the database.
 */
export default function SignIn() {
  const styles = useStyles();
  const { status } = useAuth();
  if (status.kind === 'restoring') return <View style={styles.wall} />;
  return <SignInWall />;
}

/** The router swaps to Home once the session is signed in. */
function SignInWall() {
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { markStyle, ...entrance } = useSalonEntrance();
  const compact = fontScale > 1.3 || height < 640;
  const sceneWidth = Math.min(width, 520);
  const sceneHeight = Math.min(sceneWidth * 1.24, height * (compact ? 0.43 : 0.59));
  const styles = useStyles();
  const [attempt, setAttempt] = useState<Attempt>({ kind: 'idle' });
  const waiting = useLiveQuery(unclaimedCount, 'sign-in:waiting');

  async function continueWithGoogle() {
    setAttempt({ kind: 'busy' });
    const outcome = await authSession.signIn();
    setAttempt(outcome.kind === 'failed' ? { kind: 'failed', message: outcome.message } : { kind: 'idle' });
  }

  return (
    <ScrollView style={styles.wall} contentContainerStyle={styles.content} bounces={false}>
      <Salon width={sceneWidth} height={sceneHeight} {...entrance} />
      <View style={[styles.details, { paddingTop: compact ? 10 : 22, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.title}>
          <NameText token="displayL" style={compact ? undefined : styles.name}>Hang</NameText>
          <Animated.View style={[styles.mark, markStyle]}>
            <HangMark size={32} />
          </Animated.View>
        </View>
        <NoteText testID="sign-in-tagline" token="prompt" color="ink2" style={styles.tagline}>
          {signInTagline(waiting)}
        </NoteText>
        <View style={styles.spacer} />
        {attempt.kind === 'failed' && (
          <NoteText accessibilityLiveRegion="polite" color="ink2" style={styles.error}>
            {`Sign-in didn't work: ${attempt.message}`}
          </NoteText>
        )}
        <Pill
          testID="sign-in-google"
          kind="filled"
          label={attempt.kind === 'busy' ? 'Signing in…' : 'Continue with Google'}
          disabled={attempt.kind === 'busy'}
          onPress={continueWithGoogle}
        />
      </View>
    </ScrollView>
  );
}
