// AeroGreen FarmerDesk v1
import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Calendar,
  ChevronRight,
  Clock,
  Droplets,
  ScanLine,
  Search,
  Sprout,
  Sun,
  X,
} from 'lucide-react-native';
import { AppImages } from '../../AppImages';
import { Button } from '../../components/common/Button';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import {useChoices,Quantity} from './PlantChoices';
import { KITCHEN_PLANTS } from '../../data/kitchenGardeningData';
import { colors, radii, shadows, spacing, typography } from '../../theme';

const FILTERS = ['All', 'My plants', 'Seeds', 'Vegetables', 'Herbs', 'Spring', 'Summer', 'Cool'];

export function KitchenGardeningScreen({ navigation }) {
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');

  const choices=useChoices();
  const filtered = KITCHEN_PLANTS.filter(item => {
    const q = search.trim().toLowerCase();
    if (q) {
      const matchText =
        item.name.toLowerCase().includes(q) ||
        item.urduName.includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.propagation.toLowerCase().includes(q);
      if (!matchText) return false;
    }

    if(filter==='My plants')return !!choices.items[item.id];
    if (filter === 'All') return true;
    if (filter === 'Seeds') return item.propagation.toLowerCase().includes('seed');
    if (filter === 'Vegetables') return item.category === 'Vegetable';
    if (filter === 'Herbs') return item.category === 'Herb';
    return item.seasonTags.includes(filter);
  });

  function openPlantDetails(plant) {
    navigation.navigate(ROUTES.KITCHEN_PLANT_DETAILS, {
      plantId: plant.id,
      plant,
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />
      <ScreenHeader
        title="Kitchen Gardening"
        subtitle="Tap any plant or seed for growing details"
        onBack={() => navigation.goBack()}
        dark
      />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.heroWrap}>
          <Image
            source={AppImages.banners.kitchenGardening}
            style={styles.heroImg}
            resizeMode="cover"
          />
          <View style={styles.heroFooter}>
            <Text style={styles.heroTitle}>Grow Fresh Produce at Home</Text>
            <Text style={styles.heroSub}>
              Tap any plant or seed card below to view soil mix, sowing depth,
              germination days, watering schedule, and care steps.
            </Text>
          </View>
        </View>

        <Text style={{color:'#104B36',fontWeight:'700',marginBottom:10}}>My plants · {Object.keys(choices.items).length} varieties · {Object.values(choices.items).reduce((a,b)=>a+b,0)} plants</Text>
<Text style={{marginBottom:12,color:'#48665A'}}>{choices.info||'Use + to plan your plants. Saved on this device.'}</Text>
        <View style={styles.searchBox}>
          <Search size={17} color={colors.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search plant or seed (e.g. Tomato, Dhania, Palak)..."
            placeholderTextColor={colors.textSecondary}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {FILTERS.map(f => {
            const active = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No matching plants or seeds</Text>
            <Text style={styles.emptySub}>
              Try clearing your search or selecting &quot;All&quot;.
            </Text>
          </View>
        ) : (
          filtered.map(plant => (
            <Pressable
              key={plant.id}
              onPress={() => openPlantDetails(plant)}
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
              ]}>
              <View style={styles.topRow}>
                <View style={styles.titleBlock}>
                  <Text style={styles.name}>
                    {plant.name} ({plant.urduName})
                  </Text>
                  <Text style={styles.scientific}>{plant.scientificName}</Text><StatusBadge label={plant.propagation} tone="success" />
                </View>
                <Quantity choices={choices} plant={plant}/>
              </View>

              <View style={styles.quickPillRow}>
                <View style={styles.quickPill}>
                  <Clock size={12} color="#146B3A" />
                  <Text style={styles.quickPillText}>
                    Sprouts: {plant.germinationDays}
                  </Text>
                </View>
                <View style={styles.quickPill}>
                  <Calendar size={12} color="#B7791F" />
                  <Text style={styles.quickPillText}>
                    Harvest: {plant.harvestDays}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Sun size={14} color={colors.warning} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {plant.sunlight} · {plant.potDepth}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Droplets size={14} color={colors.info} />
                <Text style={styles.metaText} numberOfLines={2}>
                  {plant.watering}
                </Text>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.seasonTag}>
                  <Sprout size={13} color="#146B3A" />
                  <Text style={styles.seasonTagText}>{plant.season}</Text>
                </View>
                <View style={styles.viewDetailsRow}>
                  <Text style={styles.viewDetailsText}>View Details</Text>
                  <ChevronRight size={15} color="#146B3A" />
                </View>
              </View>
            </Pressable>
          ))
        )}

        <Button
          title="Check Plant Health in AI Crop Doctor"
          onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_STACK)}
          icon={<ScanLine size={17} color={colors.white} />}
          style={styles.doctorBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  body: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  heroWrap: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.deepPine,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  heroImg: { width: '100%', height: 155 },
  heroFooter: { padding: spacing.md },
  heroTitle: { ...typography.h3, color: colors.white },
  heroSub: {
    ...typography.caption,
    color: colors.sage,
    marginTop: 3,
    lineHeight: 18,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.1,
    borderColor: '#D6E2D9',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    height: 46,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    marginHorizontal: spacing.sm,
    paddingVertical: 0,
  },
  chipRow: {
    paddingBottom: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.round,
    backgroundColor: colors.surface,
    borderWidth: 1.1,
    borderColor: '#D6E2D9',
    marginRight: spacing.xs + 2,
  },
  chipActive: { backgroundColor: '#146B3A', borderColor: '#146B3A' },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '500' },
  chipTextActive: { color: colors.white, fontWeight: '700' },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: { ...typography.subtitle, color: colors.textPrimary },
  emptySub: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#E1EAE2',
    padding: spacing.md + 2,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
    borderColor: '#146B3A',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.xs + 2,
  },
  titleBlock: {
    flex: 1,
    marginRight: spacing.sm,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#113B26',
  },
  scientific: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: colors.textSecondary,
    marginTop: 1,
  },
  quickPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.xs + 2,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F8F4',
    borderRadius: radii.round,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginRight: 8,
    marginBottom: 4,
  },
  quickPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#2C3E34',
    marginLeft: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: 7,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: '#EDF2EE',
  },
  seasonTag: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  seasonTagText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#4F6357',
    marginLeft: 5,
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewDetailsText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#146B3A',
    marginRight: 2,
  },
  doctorBtn: {
    marginTop: spacing.xs,
  },
});

export default KitchenGardeningScreen;
