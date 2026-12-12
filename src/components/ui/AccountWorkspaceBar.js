import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../config/theme';
import useAuthStore from '../../store/authStore';
import policy from '../../../functions/lib/accountWorkspaces';
import AccountWorkspaceSetup from '../../screens/other/AccountWorkspaceSetup';
export default function AccountWorkspaceBar() {
  const {
    user,
    workspace,
    setUser,
    setWorkspace
  } = useAuthStore();
  const [setup, setSetup] = useState(null),
    prompted = useRef(null);
  useEffect(() => {
    if (user?.participation_intent === 'both' && !user.restaurant_id && prompted.current !== user.id) {
      prompted.current = user.id;
      setSetup('partner');
    }
  }, [user?.id, user?.participation_intent, user?.restaurant_id]);
  if (!user) return null;
  const volunteer = policy.canVolunteer(user),
    partner = policy.canPartner(user);
  const action = (mode, available) => available ? setWorkspace(mode) : setSetup(mode);
  return <SafeAreaView edges={['top']} style={styles.host}>
    <View style={styles.bar}>
      <Text style={styles.label}>Your account</Text>
      <View style={styles.choices}>
        <Pressable accessibilityRole="button" {...Platform.OS === 'web' ? {
          'aria-pressed': volunteer && workspace === 'volunteer'
        } : {}} accessibilityState={{
          selected: volunteer && workspace === 'volunteer'
        }} onPress={() => action('volunteer', volunteer)} style={[styles.choice, volunteer && workspace === 'volunteer' && styles.active]}><Text style={styles.text}>{volunteer ? 'Volunteer' : 'Start volunteering'}</Text></Pressable>
        <Pressable accessibilityRole="button" {...Platform.OS === 'web' ? {
          'aria-pressed': partner && workspace === 'partner'
        } : {}} accessibilityState={{
          selected: partner && workspace === 'partner'
        }} onPress={() => action('partner', partner)} style={[styles.choice, partner && workspace === 'partner' && styles.active]}><Text style={styles.text}>{partner ? 'Partner' : 'Add organization'}</Text></Pressable>
      </View>
    </View>
    <Modal visible={!!setup} onRequestClose={() => setSetup(null)} animationType="slide" presentationStyle="pageSheet">
      {setup ? <AccountWorkspaceSetup mode={setup} onClose={() => setSetup(null)} onSaved={fresh => {
        setUser(fresh);
        setWorkspace(setup);
        setSetup(null);
      }} /> : null}
    </Modal>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  host: {
    backgroundColor: Colors.cream
  },
  bar: {
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.greenLight
  },
  label: {
    fontSize: 12,
    color: Colors.gray,
    marginRight: 'auto'
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  choice: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.greenLight,
    justifyContent: 'center'
  },
  active: {
    backgroundColor: Colors.greenLight,
    borderColor: Colors.green
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.green
  }
});
