// AeroGreen Garden polish v1
import { syncReminders } from '../../services/growthService';
import OfflinePlans from './OfflinePlans';
import { AuthContext } from '../../context/AuthContext';
import { Leaf, LayoutGrid, Droplets, Pencil, Trash2 } from 'lucide-react-native';
import GardenSearch from './GardenSearch';
import React, { useCallback, useState, useRef } from 'react';
import { View, Text, ImageBackground, Keyboard } from 'react-native';
import { ChevronRight, Sprout, MapPin, Search, X, RefreshCw } from 'lucide-react-native';
import { gardenService } from '../../services/gardenService';
import { feedback } from '../../utils/feedback';
import { AppImages } from '../../AppImages';
import { colors as c } from '../../theme';
import { ROUTES } from '../../constants/routes';
import {
  Frame,
  Tap,
  Btn,
  s,
  useGardenData,
  spaces,
  Summary,
  niceArea,
  Status,
  problem,
} from './GardenUI';

export function MyGardens({ navigation: nav }) {
  const { user } = React.useContext(AuthContext);
  const listScroll=useRef(null);
  const [searching, toggle] = useState(false),
    [q, query] = useState(''),
    [offset, move] = useState(0);
  const read = useCallback(() => gardenService.list(q, offset), [q, offset]);
  const feed = useGardenData(read);
  function search(value) {
    Keyboard.dismiss();
    toggle(false);
    listScroll.current?.scrollTo({y:0,animated:false});
    move(0);
    query(value.trim());
    if (q === value.trim() && offset === 0) feed.reload();
  }
  return (
    <Frame
      title="My Gardens"
      scrollRef={listScroll}
      header={searching?<GardenSearch initial={q} close={()=>toggle(false)} submit={search}/>:null}
      action={
        <Tap
          accessibilityLabel="Search gardens"
          onPress={() => toggle(true)}
          style={[s.icon, { backgroundColor: 'rgba(255,255,255,0.16)' }]}
        >
          <Search color={c.white} size={21} />
        </Tap>
      }
      menu
      onBack={() => nav.getParent().openDrawer()}
    >
      {!q && <ImageBackground
        source={AppImages.banners.kitchenGardening}
        style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: '#24332D' }}
        imageStyle={{ borderRadius: 20 }}
      >
        <View style={{padding: 18, gap: 9, backgroundColor: 'rgba(10, 18, 15, 0.56)'}}>
          <Text style={[s.kicker, { color: c.white }]}>GARDEN JOURNAL</Text>
          <Text style={[s.heading, { color: c.white }]}>Your growing spaces</Text>
          <Text style={{ color: c.white, lineHeight: 21 }}>
            Keep measurements, sunlight and water details together for each garden.
          </Text>
          <Btn label="+  Create garden" light style={{ backgroundColor: c.white, borderRadius: 13, marginTop: 4 }} onPress={() => nav.navigate('GardenForm')} />
        </View>
      </ImageBackground>}
      <View style={s.row}>
        {q ? (
          <Tap
            accessibilityLabel="Clear search"
            onPress={() => search('')}
            style={[
              s.row,
              {
                backgroundColor: c.softGreen,
                paddingHorizontal: 12,
                minHeight: 44,
                borderRadius: 22,
                flex: 1,
              },
            ]}
          >
            <Text style={[s.label, { flex: 1 }]} numberOfLines={1}>
              {q}
            </Text>
            <X color={c.primary} size={16} />
          </Tap>
        ) : (
          <Text style={[s.title, { flex: 1 }]}>Recently updated</Text>
        )}
        <Tap style={s.icon} accessibilityLabel="Refresh gardens" onPress={feed.reload}>
          <RefreshCw color={c.primary} size={19} />
        </Tap>
      </View>
      <Status feed={feed} />
      {!!feed.error && <OfflinePlans owner={user?.id} />}
      {feed.data?.items.length === 0 && (
        <View style={s.card}>
          <Text style={s.body}>
            {offset
              ? 'Go back to the previous page.'
              : q
                ? 'No matching gardens. Try another name.'
                : 'Create your first garden to see it here.'}
          </Text>
        </View>
      )}
      {feed.data?.items.map((row) => (
        <Tap
          key={row.id}
          style={[s.card, s.row]}
          onPress={() => nav.navigate('GardenDetails', { id: row.id })}
        >
          <View style={[s.icon, { backgroundColor: c.softGreen }]}>
            <Sprout color={c.primary} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.kicker}>{spaces[row.space_type].toUpperCase()}</Text>
            <Text style={s.title}>{row.name}</Text>
            <Text style={s.label}>{niceArea(row)}</Text>
            <View style={s.row}>
              <MapPin size={14} color={c.secondary} />
              <Text style={[s.body, { flex: 1 }]}>{row.location}</Text>
            </View>
          </View>
          <ChevronRight color={c.primary} size={20} />
        </Tap>
      ))}
      <View style={s.row}>
        {offset > 0 && <Btn light label="Previous" onPress={() => move(offset - 15)} />}
        {feed.data?.more && <Btn light label="Next page" onPress={() => move(offset + 15)} />}
      </View>
      <Btn
        light
        label="Browse plant guides"
        onPress={() => nav.navigate(ROUTES.KITCHEN_GARDENING)}
      />
    </Frame>
  );
}
export function GardenDetails({ route, navigation: nav }) {
  const { id } = route.params;
  const read = useCallback(() => gardenService.get(id), [id]);
  const feed = useGardenData(read),
    row = feed.data;
  const [busy, lock] = useState(false),
    pending = useRef(false);
  async function remove() {
    if (pending.current) return;
    pending.current = true;
    lock(true);
    try {
      await gardenService.remove(id, row.version);
      syncReminders().catch(() =>
        feedback.warning('Reminder sync pending', 'Reopen AeroGreen when connected.'),
      );
      feedback.success('Garden deleted');
      if (nav.isFocused()) nav.goBack();
    } catch (e) {
      feedback.error('Could not confirm deletion', problem(e));
      feed.reload();
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  function confirm() {
    feedback.confirm(
      'Delete garden?',
      'Permanently remove “' +
        row.name +
        '” and all measurements, layouts, watering logs and growth photos? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: remove },
      ],
    );
  }
  return (
    <Frame title="Garden details" onBack={() => nav.goBack()} disabled={busy}>
      <Status feed={feed} />
      {row && (
        <>
          <Summary row={row} />
          <View style={[s.card, { gap: 0, paddingVertical: 4 }]}>
            {[
              [LayoutGrid, 'Garden layout', 'LayoutPlanner'],
              [Droplets, 'Watering schedule', 'Watering'],
              [Sprout, 'Recommended plants', 'PlantMatches'],
              [Leaf, 'Growth journal', 'Growth'],
            ].map(([Icon, label, screen], i) => (
              <Tap
                key={screen}
                disabled={busy}
                accessibilityLabel={label}
                style={[
                  s.row,
                  { paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.border },
                ]}
                onPress={() => nav.navigate(screen, { id })}
              >
                <View style={[s.icon, { backgroundColor: c.softGreen }]}>
                  <Icon size={21} color={c.primary} />
                </View>
                <Text style={[s.label, { flex: 1 }]}>{label}</Text>
                <ChevronRight size={18} color={c.secondary} />
              </Tap>
            ))}
          </View>
          <View style={s.row}>
            {[
              [Pencil, 'Edit garden', () => nav.navigate('GardenForm', { id })],
              [Trash2, busy ? 'Deleting…' : 'Delete garden', confirm],
            ].map(([Icon, label, action], i) => (
              <Tap
                key={i}
                disabled={busy}
                accessibilityLabel={label}
                onPress={action}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  minHeight: 50,
                  padding: 8,
                  borderRadius: 15,
                  backgroundColor: i ? '#FFF1EC' : c.softGreen,
                }}
              >
                <Icon size={17} color={i ? '#923D2D' : c.primary} />
                <Text
                  style={[
                    s.label,
                    { flexShrink: 1, fontSize: 14, color: i ? '#923D2D' : c.primary },
                  ]}
                >
                  {label}
                </Text>
              </Tap>
            ))}
          </View>
          <Text style={s.body}>Last saved · {new Date(row.updated_at).toLocaleString()}</Text>
        </>
      )}
    </Frame>
  );
}
