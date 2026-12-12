import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Type, Spacing } from '../../config/theme';
import BrushText from '../../components/ui/BrushText';
import AuthScaffold from '../../components/ui/AuthScaffold';
import { getSignupDraft, updateSignupDraft } from '../../services/signupDraft';
import ResponsiveContainer from '../../components/ui/ResponsiveContainer';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { TouchableOpacity } from 'react-native';
import { emailAlreadyRegistered } from '../../services/auth';
import { phoneAlreadyRegistered } from '../../services/duplicates';
import { notify } from '../../services/ui';
import Screen from '../../components/ui/Screen';
import useResponsiveLayout from '../../hooks/useResponsiveLayout';
import CityStateAutocomplete from '../../components/ui/CityStateAutocomplete';
import DatePicker from '../../components/ui/DatePicker';
import { validateDob, dobToIso, ageBandFor, guardianRequired } from '../../services/ageBands';

export default function SignupStep1({ navigation, route }) {
  const { contentStyle } = useResponsiveLayout();
  const [participationIntent,setParticipationIntent] = useState(route?.params?.intent === 'both' || getSignupDraft()?.participationIntent === 'both' ? 'both' : 'volunteer');
  const [checking, setChecking] = useState(false);
  // Coming back from step 2 keeps what was already typed.
  const saved = getSignupDraft() || {};
  const [name, setName] = useState(saved.name || '');
  const [email, setEmail] = useState(saved.email || '');
  const [password, setPassword] = useState(saved.password || '');
  const [phone, setPhone] = useState(saved.phone || '');
  const [dob, setDob] = useState(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(saved.dob || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }); // JS Date instance from DatePicker
  const [scope, setScope] = useState(saved.country && !['US', 'USA'].includes(saved.country) ? 'international' : 'national');
  const [city, setCity] = useState(saved.city || '');
  const [state, setStateVal] = useState(saved.state || '');
  const [country, setCountry] = useState(saved.country || 'USA');
  const [zip, setZip] = useState(saved.zip || '');
  const [errors, setErrors] = useState({});

  // Top-of-form banner message. We surface validation + duplicate errors
  // BOTH here and as a popup, because the inline red text under each
  // input was easy to miss (especially on a tall form where the empty
  // password is below the fold).
  const [banner, setBanner] = useState(null);

  function validate() {
    const e = {};
    if (!name.trim()) e.name = 'Name is required';
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Invalid email';
    if (!password) e.password = 'Password is required';
    else if (password.length < 6) e.password = 'At least 6 characters';
    // Phone is now required — we use SMS for pickup alerts, event
    // reminders, and safety dispatch. Mirrors the consent the user
    // signs at contract time.
    const digits = (phone || '').replace(/\D/g, '');
    if (!phone.trim()) e.phone = 'Phone is required';
    else if (digits.length < 7) e.phone = 'Enter a valid phone number';
    // DOB — required for age-band derivation. Blueprint §26.4 requires
    // guardian consent for under-18 accounts, so we can't route the
    // signup correctly without knowing age.
    const dobCheck = validateDob(dob);
    if (!dobCheck.ok) e.dob = dobCheck.reason;
    if (!city.trim()) e.city = 'City is required';
    if (scope === 'national' && !state.trim()) e.state = 'State is required';
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.values(e)[0];
      setBanner({ code: 'BN-001', text: first });
    } else {
      setBanner(null);
    }
    return Object.keys(e).length === 0;
  }

  function showError(code, fieldKey, text) {
    setErrors((prev) => ({ ...prev, [fieldKey]: text }));
    setBanner({ code, text });
    notify('Account error ' + code, text);
  }

  async function handleNext() {
    if (!validate()) return;
    // Preflight: catch a duplicate email AND duplicate phone here so the
    // user doesn't burn through Step 2 and Step 3 only to find out at
    // Submit. Firebase Auth re-checks the email at create time as the
    // authoritative gate; phone uniqueness is enforced in Firestore at
    // create time via duplicates.js → phoneAlreadyRegistered.
    setChecking(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone = (phone || '').replace(/\D/g, '');

      const [emailTaken, phoneTaken] = await Promise.all([
        emailAlreadyRegistered(cleanEmail),
        cleanPhone.length >= 10 ? phoneAlreadyRegistered(cleanPhone) : Promise.resolve(false),
      ]);

      if (emailTaken) {
        showError('BN-101', 'email',
          'That email is already registered. Sign in instead, or use a different email.');
        return;
      }
      if (phoneTaken) {
        showError('BN-102', 'phone',
          'That phone number is already on another BetterNature account.');
        return;
      }
    } catch (err) {
      // Lookup failed — log but let user proceed; create-time still blocks.
      console.warn('Signup preflight failed:', err);
    } finally {
      setChecking(false);
    }
    setBanner(null);
    // dob → ISO string + derived age_band so SignupStep3 and signUp()
    // can persist both without recomputing. guardian_required drives
    // the pending guardian-consent step (Phase 2 scope).
    const payload = {
      name, email, password, phone, city, state, country, zip, participationIntent,
      dob: dobToIso(dob),
      age_band: ageBandFor(dob),
      guardian_required: guardianRequired(dob),
    };
    // Kept in memory only — never in route params (they become the URL on web).
    updateSignupDraft(payload);
    navigation.navigate('SignupStep2');
  }

  return (
    <AuthScaffold title="Join BetterNature" subtitle="Tell us about yourself. It takes about three minutes."
      step={1} steps={['About you', 'Your chapter', 'Verify your ID']} kicker={participationIntent==='both'?'Volunteer + partner':'For volunteers'} headline={'Rescue food.\nRestore nature.'}
      onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Welcome'))}>

        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:24}}>
          {['volunteer','both'].map(intent=><TouchableOpacity key={intent} accessibilityRole="radio" {...(Platform.OS==='web'?{'aria-checked':participationIntent===intent}:{})} accessibilityState={{checked:participationIntent===intent}} onPress={()=>setParticipationIntent(intent)} style={{minHeight:44,padding:12,borderRadius:12,borderWidth:1,borderColor:Colors.green,backgroundColor:participationIntent===intent?Colors.greenLight:'transparent'}}><Text style={{color:Colors.green,fontWeight:'600'}}>{intent==='both'?'Volunteer + Partner':'Volunteer'}</Text></TouchableOpacity>)}
        </View>
        {participationIntent==='both'?<Text style={{color:Colors.green,marginBottom:16}}>Create your personal account first, then add your organization. Each is reviewed separately.</Text>:null}
        {banner ? (
          <View style={styles.banner}>
            <Text style={styles.bannerCode}>{banner.code}</Text>
            <Text style={styles.bannerText}>{banner.text}</Text>
          </View>
        ) : null}

        <Input
          label="Full Name"
          placeholder="Your name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          autoCapitalize="words"
        />
        <Input
          label="Email"
          placeholder="you@email.com"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input
          label="Password"
          placeholder="At least 6 characters"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
        />
        <Input
          label="Phone *"
          placeholder="(555) 123-4567"
          value={phone}
          onChangeText={setPhone}
          error={errors.phone}
          keyboardType="phone-pad"
        />

        {/* Date of birth — required so we can route under-18 signups
            through guardian consent. Derived age_band goes to signup
            payload; the DOB itself is stored on the user doc. */}
        <Text style={styles.label}>Date of birth *</Text>
        <DatePicker
          value={dob}
          onChange={setDob}
          placeholder="MM / DD / YYYY"
          accessibilityLabel="Date of birth"
          invalid={!!errors.dob}
        />
        {errors.dob ? <Text style={styles.dobError}>{errors.dob}</Text> : null}
        {dob && guardianRequired(dob) ? (
          <Text style={styles.dobHint}>
            You're under 18 — a parent or guardian will be asked to co-sign your account after signup.
          </Text>
        ) : null}

        {/* National / International toggle. National constrains the
            city autocomplete to the US and shows the State + ZIP
            fields; International opens it world-wide and shows the
            Country chip with a free-form state/region. */}
        <Text style={styles.label}>Where are you?</Text>
        <View style={styles.scopeRow} accessibilityRole="radiogroup" accessibilityLabel="Where are you?">
          {[
            { key: 'national',      label: 'United States' },
            { key: 'international', label: 'International' },
          ].map((opt) => {
            const active = scope === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.scopeChip, active && styles.scopeChipActive]}
                onPress={() => {
                  setScope(opt.key);
                  // Reset selection when switching scope so a US pick
                  // doesn't leak into the international tab.
                  setCity(''); setStateVal('');
                  setCountry(opt.key === 'national' ? 'USA' : '');
                }}
                activeOpacity={0.85}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={opt.label}
              >
                <Text style={[styles.scopeChipText, active && styles.scopeChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <CityStateAutocomplete
          label="City *"
          value={city}
          onChangeText={setCity}
          countryFilter={scope === 'national' ? 'us' : undefined}
          error={errors.city}
          onSelect={(p) => {
            setCity(p.city);
            setStateVal(p.state);
            setCountry(p.countryCode || p.country || (scope === 'national' ? 'USA' : ''));
          }}
        />
        <View style={styles.row}>
          <Input
            label={scope === 'national' ? 'State *' : 'State / region'}
            placeholder={scope === 'national' ? 'TN' : 'Region'}
            value={state}
            onChangeText={setStateVal}
            error={errors.state}
            containerStyle={styles.halfInput}
            autoCapitalize="characters"
            maxLength={scope === 'national' ? 4 : 60}
          />
          {scope === 'national' ? (
            <Input
              label="ZIP code"
              placeholder="ZIP"
              value={zip}
              onChangeText={setZip}
              keyboardType="number-pad"
              containerStyle={styles.halfInput}
            />
          ) : (
            <Input
              label="Country"
              placeholder="USA / UK / IND…"
              value={country}
              onChangeText={setCountry}
              containerStyle={styles.halfInput}
              autoCapitalize="characters"
              maxLength={3}
            />
          )}
        </View>

        <Button
          title={checking ? 'Checking…' : 'Next'}
          onPress={handleNext}
          loading={checking}
          disabled={checking}
          style={styles.btn}
        />

        <Text style={styles.loginLink} onPress={() => navigation.navigate('Login')}>
          Already have an account? <Text style={styles.loginBold}>Sign in</Text>
        </Text>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: Colors.cream,
    ...(Platform.OS === 'web' ? { height: '100vh' } : null),
  },
  // padding provided by useResponsiveLayout
  title: { color: Colors.green },
  subtitle: { ...Type.body, color: Colors.gray, marginTop: 4, marginBottom: 24 },
  row: { flexDirection: 'row', gap: 12 },
  halfInput: { flex: 1 },
  label: { fontSize: 14, fontWeight: '600', color: Colors.dark, marginBottom: 8, marginTop: 10, letterSpacing: 0.2 },
  dobError: { color: '#B42318', fontSize: 13, marginTop: 6, fontWeight: '500' },
  dobHint: { color: Colors.gray, fontSize: 12.5, marginTop: 6, lineHeight: 18, fontStyle: 'italic' },
  scopeRow: { flexDirection: 'row', gap: 8, marginBottom: 14, backgroundColor: '#F7F5EF', padding: 4, borderRadius: 999 },
  scopeChip: { flex: 1, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center' },
  scopeChipActive: { backgroundColor: Colors.white, shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 2 },
  scopeChipText: { fontSize: 13, fontWeight: '700', color: Colors.gray, letterSpacing: 0.3 },
  scopeChipTextActive: { color: Colors.green },
  btn: { marginTop: 8 },
  loginLink: { textAlign: 'center', marginTop: 22, fontSize: 15, color: Colors.gray, lineHeight: 44 },
  loginBold: { color: Colors.pink, fontWeight: '700' },
  banner: {
    backgroundColor: '#FFE5EE',
    borderLeftWidth: 4,
    borderLeftColor: '#C41E5A',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bannerCode: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C41E5A',
    letterSpacing: 0.5,
    backgroundColor: 'rgba(196,30,90,0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    color: '#7A1838',
    lineHeight: 18,
  },
});
