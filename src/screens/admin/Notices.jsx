import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { feedback } from '../../utils/feedback';
import {
  Page,
  Button,
  s,
  ask,
  useAction,
  useData,
  send,
  roleLabels,
  Input,
  Options,
  Pager,
  stamp,
} from './Common';
const types = { issue: 'Service issue', update: 'Major update', news: 'Notice' };
const audiences = { all: 'All active accounts', ...roleLabels };
function pkt(date) {
  return date
    ? new Date(new Date(date).getTime() + 5 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
    : '';
}

export function Notices({ navigation: nav }) {
  const [offset, move] = useState(0),
    feed = useData('notices', { offset }),
    { run, saving } = useAction();
  return (
    <Page title="Announcements" nav={nav} feed={feed}>
      <Button label="+  New announcement" onPress={() => nav.navigate('WriteNotice')} />
      <Text style={s.body}>In-app delivery. For one person, use Users → Message.</Text>
      {feed.data?.items.map((n) => (
        <View key={n.id} style={s.card}>
          <Text style={s.tag}>
            {types[n.kind].toUpperCase()} · {n.state.toUpperCase()}
          </Text>
          <Text style={s.title}>{n.title}</Text>
          <Text style={s.body}>{n.message}</Text>
          {!!n.eta && <Text style={s.label}>{pkt(n.eta)} PKT</Text>}
          <Text style={s.body}>
            {n.recipient || audiences[n.audience] || 'Individual'} · {stamp(n.updated)}
          </Text>
          {n.state !== 'withdrawn' && (
            <>
              <Text style={s.label}>
                {n.sent} delivered · {n.read} marked read
              </Text>
              <View style={s.wrap}>
                {n.state === 'published' && (
                  <>
                    <Button
                      label="Edit"
                      light
                      onPress={() => nav.navigate('WriteNotice', { notice: n })}
                    />
                    <Button
                      label={n.kind === 'issue' ? 'Resolve' : 'Complete'}
                      onPress={() => nav.navigate('WriteNotice', { notice: n, resolve: true })}
                    />
                  </>
                )}
                <Button
                  label="Withdraw"
                  danger
                  disabled={saving}
                  onPress={() =>
                    ask(
                      'Withdraw notice',
                      'Remove it from recipient inboxes? This cannot undo previous views.',
                      () =>
                        run(
                          () => send('notices/' + n.id + '/withdraw'),
                          'Notice withdrawn',
                          feed.reload,
                        ),
                      true,
                    )
                  }
                />
              </View>
            </>
          )}
        </View>
      ))}
      <Pager feed={feed} offset={offset} move={move} />
    </Page>
  );
}

export function WriteNotice({ navigation: nav, route }) {
  const { notice: n, person, resolve } = route.params || {};
  const [kind, type] = useState(n?.kind || 'news'),
    [audience, select] = useState(n?.audience || (person ? 'individual' : 'all'));
  const [title, name] = useState(n?.title || ''),
    [message, write] = useState(resolve ? '' : n?.message || ''),
    [time, when] = useState(resolve ? '' : pkt(n?.eta));
  const { run, saving } = useAction();
  const who = person?.name || n?.recipient || audiences[audience] || 'Original recipients';
  const label = resolve ? 'Send closing update' : n ? 'Update notice' : 'Publish now';
  function publish() {
    if (title.trim().length < 3 || message.trim().length < 3)
      return feedback.warning(
        'Complete the message',
        'Use at least three characters in the title and message.',
      );
    const eta = time ? time.trim().replace(' ', 'T') + ':00+05:00' : null;
    if (
      !resolve &&
      ((kind === 'issue' && !eta) ||
        (eta &&
          (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(time) ||
            !(Date.parse(eta) > Date.now()) ||
            pkt(eta) !== time)))
    )
      return feedback.warning(
        'Check the expected time',
        'Use a future date and time in Pakistan, YYYY-MM-DD HH:mm.',
      );
    const data = {
      title,
      message,
      eta,
      ...(n ? {} : { kind, audience, recipient_id: person?.id || null }),
    };
    const path = n ? 'notices/' + n.id + '/' + (resolve ? 'resolve' : 'edit') : 'notices';
    ask(
      label,
      who +
        ' · ' +
        title +
        '\n' +
        message +
        (time ? '\n' + time + ' PKT' : '') +
        '\nThis appears in the app immediately.',
      () =>
        run(
          () => send(path, data),
          (r) => (n ? 'Notice updated' : 'Sent to ' + r.sent + ' accounts'),
          () => nav.goBack(),
        ),
    );
  }
  return (
    <Page nav={nav} title={resolve ? 'Closing update' : n ? 'Edit notice' : 'New announcement'} back>
      <View style={s.card}>
        {!n && (
          <>
            <Text style={s.tag}>MESSAGE TYPE</Text>
            <Options items={types} value={kind} choose={type} />
          </>
        )}
        <Text style={s.tag}>AUDIENCE</Text>
        {n || person ? (
          <Text style={s.label}>{who}</Text>
        ) : (
          <Options items={audiences} value={audience} choose={select} />
        )}
        <Input
          label="Title"
          value={title}
          editable={!resolve}
          onChangeText={name}
          maxLength={120}
          placeholder="e.g. Map service interruption"
        />
        <Input
          label={resolve ? 'What has changed?' : 'Message'}
          value={message}
          onChangeText={write}
          multiline
          maxLength={1200}
          placeholder="Explain the impact and what users should do."
        />
        {!resolve && (
          <>
            <Input
              label={kind === 'issue' ? 'Expected fix · PKT' : 'Expected time · PKT (optional)'}
              placeholder="YYYY-MM-DD HH:mm"
              maxLength={16}
              value={time}
              onChangeText={when}
            />
            <View style={s.wrap}>
              {[30, 60, 120].map((m) => (
                <Button
                  key={m}
                  label={'+' + m + ' min'}
                  light
                  onPress={() => when(pkt(Date.now() + m * 60000))}
                />
              ))}
            </View>
            <Text style={s.body}>This time appears in the message. It does not delay publication.</Text>
          </>
        )}
      </View>
      <Button label={saving ? 'Sending…' : label} disabled={saving} onPress={publish} />
    </Page>
  );
}
