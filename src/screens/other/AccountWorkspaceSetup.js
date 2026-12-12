import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, KeyboardAvoidingView, Platform, SafeAreaView } from 'react-native';
import { Colors } from '../../config/theme';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import DatePicker from '../../components/ui/DatePicker';
import useAuthStore from '../../store/authStore';
import { PARTNER_TYPES } from '../../config/partnerTypes';
import { fetchChapters } from '../../services/database';
import { enrollWorkspace } from '../../services/accountWorkspaces';
import { dobToIso, validateDob } from '../../services/ageBands';
export default function AccountWorkspaceSetup({
  mode,
  onSaved,
  onClose
}) {
  const user = useAuthStore(s => s.user),
    partner = mode === 'partner';
  const [form, setForm] = useState({
    name: partner ? user.business_name || '' : user.first_name || '',
    address: '',
    phone: user.phone || '',
    contact_name: partner ? user.name : '',
    chapter_id: user.chapter_id || '',
    partner_type: 'other'
  });
  const [dob, setDob] = useState(null),
    [chapters, setChapters] = useState([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const update = (key, value) => setForm(s => ({
    ...s,
    [key]: value
  }));
  useEffect(() => {
    let alive = true;
    fetchChapters().then(list => {
      if (alive) setChapters(list);
    }).catch(() => {
      if (alive) setError('Chapters could not load. Close and try again.');
    });
    return () => {
      alive = false;
    };
  }, []);
  async function submit() {
    setError('');
    if (!form.name.trim() || form.phone.replace(/\D/g, '').length < 7 || !form.chapter_id || partner && !form.address.trim()) return setError('Complete the name, contact phone, address (for partners), and chapter.');
    if (!partner && !validateDob(dob).ok) return setError(validateDob(dob).reason);
    setLoading(true);
    try {
      const {
        user: fresh
      } = await enrollWorkspace(user.id, partner ? {
        mode,
        organization: form
      } : {
        mode,
        name: form.name,
        phone: form.phone,
        chapter_id: form.chapter_id,
        dob: dobToIso(dob)
      });
      onSaved(fresh);
    } catch (e) {
      setError(e?.message || 'We couldn’t save this profile. Try again; your existing account is unchanged.');
    } finally {
      setLoading(false);
    }
  }
  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled"><View style={styles.content}>
  <Pressable onPress={onClose} disabled={loading} accessibilityRole="button" style={styles.close}><Text style={styles.link}>Close</Text></Pressable>
  <Text style={styles.title} accessibilityRole="header">{partner ? 'Add your organization' : 'Volunteer with BetterNature'}</Text>
  <Text style={styles.body}>{partner ? 'Use this same account to volunteer and manage food donations. Your organization is reviewed separately before it can post surplus.' : 'Keep your partner profile and add personal volunteer access. Volunteer approval, ID, agreements, and driver checks still apply.'}</Text>
  <Input label={partner ? 'Organization name' : 'Your full name'} value={form.name} onChangeText={v => update('name', v)} autoCapitalize="words" />
  {partner ? <><Text style={styles.label}>Organization type</Text><View style={styles.options}>{PARTNER_TYPES.map(type => <Pressable key={type.key} accessibilityRole="radio" {...Platform.OS === 'web' ? {
                'aria-checked': form.partner_type === type.key
              } : {}} accessibilityState={{
                checked: form.partner_type === type.key
              }} onPress={() => update('partner_type', type.key)} style={[styles.option, form.partner_type === type.key && styles.selected]}><Text style={styles.link}>{type.label}</Text></Pressable>)}</View><Input label="Organization address" hint="Include city and postal code so volunteers can find you." value={form.address} onChangeText={v => update('address', v)} /><Input label="Contact name" value={form.contact_name} onChangeText={v => update('contact_name', v)} /></> : <><Text style={styles.label}>Date of birth</Text><DatePicker value={dob} onChange={setDob} accessibilityLabel="Date of birth" /><Text style={styles.body}>Under 18? A parent or guardian will need to co-sign.</Text></>}
  <Input label="Contact phone" keyboardType="phone-pad" value={form.phone} onChangeText={v => update('phone', v)} />
  <Text style={styles.label}>Your chapter</Text>
  {user.chapter_id ? <Text style={styles.chapter}>{user.chapter_name || chapters.find(c => c.id === user.chapter_id)?.name || 'Your current chapter'}</Text> : <View style={styles.options}>{chapters.map(chapter => <Pressable key={chapter.id} accessibilityRole="radio" {...Platform.OS === 'web' ? {
              'aria-checked': form.chapter_id === chapter.id
            } : {}} accessibilityState={{
              checked: form.chapter_id === chapter.id
            }} onPress={() => update('chapter_id', chapter.id)} style={[styles.option, form.chapter_id === chapter.id && styles.selected]}><Text style={styles.link}>{chapter.name || chapter.city || chapter.id}</Text></Pressable>)}</View>}
  {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  <Button title={partner ? 'Submit organization for review' : 'Add volunteer access'} loading={loading} onPress={submit} />
  <Text style={styles.body}>One email. One sign-in. Your existing history stays with your account.</Text>
 </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.cream
  },
  scroll: {
    flexGrow: 1,
    padding: 24
  },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: 16,
    paddingBottom: 32
  },
  close: {
    alignSelf: 'flex-end',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
    color: Colors.green
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    color: Colors.gray
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.green
  },
  link: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.green
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8
  },
  option: {
    minHeight: 44,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.greenLight,
    justifyContent: 'center'
  },
  selected: {
    backgroundColor: Colors.greenLight,
    borderColor: Colors.green
  },
  chapter: {
    fontSize: 16,
    color: Colors.green,
    padding: 16,
    backgroundColor: Colors.greenLight,
    borderRadius: 12
  },
  error: {
    fontSize: 14,
    color: '#B42318',
    lineHeight: 21
  }
});
