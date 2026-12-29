// AeroGreen FarmerDesk v1
import {Review} from '../../components/SupportDesk';
import React, { useState } from 'react';
import { View, Text } from 'react-native';
import {
  Page,
  Button,
  Options,
  Input,
  s,
  ask,
  useAction,
  useList,
  send,
  roleLabels,
  stamp,
} from './Common';
import { feedback } from '../../utils/feedback';

export function Accounts({ navigation: nav }) {
  const { feed, controls, pager } = useList('users'),
    { run, saving } = useAction();
  function action(u, key, label, danger = false) {
    const hint = {
      archive:
        'This account will disappear from the directory and lose access. You can restore it from Archived.',
      restore: 'This will reactivate the account.',
      block: 'Sign out all devices and prevent login.',
      unblock: 'Allow this user to log in again.',
      logout: 'Sign out all devices. The account stays enabled.',
    };
    return (
      <Button
        label={label}
        light
        danger={danger}
        disabled={saving}
        onPress={() =>
          ask(
            label,
            u.full_name + ' · ' + hint[key],
            () => run(() => send('users/' + u.id + '/' + key), 'Account updated', feed.reload),
            danger,
          )
        }
      />
    );
  }
  return (
    <Page title="User accounts" nav={nav} feed={feed}>
      <Button label="+  Add user" onPress={() => nav.navigate('StaffAccountForm')} />
      {controls({
        all: 'All',
        signed_in: 'Signed in',
        online: 'Active',
        blocked: 'Blocked',
        archived: 'Archived',
      })}
      {feed.data?.items.map((u) => (
        <View key={u.id} style={s.card}>
          <Text style={s.tag}>
            {u.archived
              ? 'ARCHIVED'
              : !u.active
                ? 'BLOCKED'
                : u.online
                  ? 'ACTIVE · 2 MIN'
                  : u.signed_in
                    ? 'SIGNED IN'
                    : 'SIGNED OUT'}
          </Text>
          <Text style={s.title}>{u.full_name}</Text>
          <Text style={s.label}>{u.roles.map((r) => roleLabels[r] || r).join(', ')}</Text>
          <Text selectable style={s.body}>
            {u.email}
            {'\n'}
            {u.phone}
          </Text>
          <Text style={s.body}>Last login · {stamp(u.last_login)}</Text>
          {u.editable&&u.active&&!u.archived&&<Review uid={u.id}/>}{u.editable ? (
            u.archived ? (
              action(u, 'restore', 'Restore account')
            ) : (
              <View style={s.wrap}>
                <Button
                  label="Edit"
                  light
                  onPress={() => nav.navigate('StaffAccountForm', { user: u })}
                />
                {u.active && (
                  <Button
                    label="Message"
                    onPress={() =>
                      nav.navigate('WriteNotice', { person: { id: u.id, name: u.full_name } })
                    }
                  />
                )}
                {u.signed_in && action(u, 'logout', 'Sign out')}
                {u.active ? action(u, 'block', 'Block', true) : action(u, 'unblock', 'Unblock')}
                {action(u, 'archive', 'Archive account', true)}
              </View>
            )
          ) : (
            <Text style={s.body}>Protected account</Text>
          )}
        </View>
      ))}
      {pager}
    </Page>
  );
}

export function AccountForm({ route, navigation: nav }) {
  const u = route.params?.user;
  const { run, saving } = useAction();
  const [form, set] = useState({
    full_name: u?.full_name || '',
    email: u?.email || '',
    phone: u?.phone || '',
    role: u?.roles?.[0] || 'farmer',
    ...(!u ? { password: '' } : {}),
  });
  const change = (key, value) => set((v) => ({ ...v, [key]: value }));
  const input = (key, label, other = {}) => (
    <Input label={label} value={form[key]} onChangeText={(v) => change(key, v)} {...other} />
  );
  function save() {
    if (!form.email.trim() || !form.phone.trim() || !form.full_name.trim() || (!u && !form.password))
      return feedback.warning('Missing details', 'Fill in all account fields.');
    ask(
      u ? 'Save account changes' : 'Create account',
      u ? 'Editing signs the user out on all devices.' : form.email + ' · ' + roleLabels[form.role],
      () =>
        run(
          () => send(u ? 'users/' + u.id : 'users', form, u ? 'put' : 'post'),
          u ? 'Account updated' : 'Account created',
          () => nav.goBack(),
        ),
    );
  }
  return (
    <Page title={u ? 'Edit account' : 'New account'} nav={nav} back>
      <View style={s.card}>
        <Text style={s.tag}>ACCOUNT TYPE</Text>
        <Options items={roleLabels} value={form.role} choose={(v) => change('role', v)} />
        {input('full_name', 'Full name', { maxLength: 120 })}
        {input('email', 'Email', { autoCapitalize: 'none', keyboardType: 'email-address' })}
        {input('phone', 'Phone', { keyboardType: 'phone-pad' })}
        {!u &&
          input('password', 'Initial password', {
            secureTextEntry: true,
            autoCapitalize: 'none',
            maxLength: 128,
          })}
        {!u && (
          <Text style={s.body}>
            Use 8+ characters with upper case, lower case and a number. Ask the user to change it after
            login.
          </Text>
        )}
      </View>
      <Button
        label={saving ? 'Saving…' : u ? 'Save changes' : 'Create account'}
        disabled={saving}
        onPress={save}
      />
    </Page>
  );
}
