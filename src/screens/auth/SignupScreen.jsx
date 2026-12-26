import {feedback} from '../../utils/feedback';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Clock,
  Home,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react-native';
import {
  AuthOrDivider,
  AuthOutlineButton,
  AuthPrimaryButton,
} from '../../components/auth/AuthButtons';
import { AuthCheckbox } from '../../components/auth/AuthCheckbox';
import { AuthInput } from '../../components/auth/AuthInput';
import { AuthShell } from '../../components/auth/AuthShell';
import { publicTypes } from '../../constants/accountTypes';
import { ROUTES } from '../../constants/routes';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/authService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';
import { signupSchema } from '../../validations/authSchemas';

const PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad ICT',
  'Gilgit-Baltistan',
];
const MANAGEMENT_TYPES = ['Owner', 'Tenant', 'Sharecropper', 'Farm Manager'];
const CROP_OPTIONS = [
  'Wheat',
  'Rice',
  'Cotton',
  'Maize',
  'Sugarcane',
  'Potato',
  'Vegetables',
];

function getPasswordStrength(password = '') {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 2) return { level: 1, label: 'Weak', color: colors.error };
  if (score === 3) return { level: 2, label: 'Fair', color: colors.warning };
  if (score === 4) return { level: 3, label: 'Good', color: '#218653' };
  return { level: 4, label: 'Strong', color: '#146B3A' };
}

export function SignupScreen({ navigation }) {
  const { language } = useLanguage();
  const [selectedCrops, setSelectedCrops] = useState(['Wheat']);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      account_type: 'farmer',
      full_name: '',
      email: '',
      phone: '+92',
      password: '',
      confirm_password: '',
      province: 'Punjab',
      district: '',
      tehsil_or_city: '',
      village_or_locality: '',
      farming_experience_years: '',
      farm_management_type: 'Owner',
      accept_terms: false,
      accept_privacy: false,
      accept_account_processing: false,
      optional_data_sharing: false,
    },
  });

  const type = watch('account_type');
  const passwordValue = watch('password');
  const selectedProvince = watch('province');
  const selectedMgmt = watch('farm_management_type');
  const strength = getPasswordStrength(passwordValue);

  function toggleCrop(crop) {
    setSelectedCrops(prev =>
      prev.includes(crop) ? prev.filter(c => c !== crop) : [...prev, crop],
    );
  }

  async function onSubmit(values) {
    setSubmitting(true);
    setServerError(null);
    try {
      const expNum = values.farming_experience_years
        ? parseInt(values.farming_experience_years, 10)
        : null;
      const result = await authService.register({
        account_type: values.account_type,
        full_name: values.full_name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        password: values.password,
        confirm_password: values.confirm_password,
        preferred_language: language,
        province: values.province,
        district: values.district.trim(),
        tehsil_or_city: values.tehsil_or_city?.trim() || null,
        village_or_locality: values.village_or_locality?.trim() || null,
        farming_experience_years: values.account_type === 'farmer' && Number.isFinite(expNum) ? expNum : null,
        farm_management_type: values.account_type === 'farmer' ? values.farm_management_type || null : null,
        primary_crop_interests: values.account_type === 'farmer' ? selectedCrops : [],
        accept_terms: values.accept_terms,
        accept_privacy: values.accept_privacy,
        accept_account_processing: values.accept_account_processing,
        optional_data_sharing: Boolean(values.optional_data_sharing),
      });

      if (result.requires_verification) {
        navigation.navigate(ROUTES.OTP_VERIFICATION, {
          identifier: result.user.email,
          purpose: 'account_verification',
          devNotice: result.dev_notice,
        });
      } else {
        feedback.success(
          'Account Created',
          'Your AeroGreen account is ready. Please sign in with your credentials.',
          [
            {
              text: 'Go to Login',
              onPress: () =>
                navigation.reset({
                  index: 0,
                  routes: [
                    {
                      name: ROUTES.LOGIN,
                      params: { identifier: result.user.email },
                    },
                  ],
                }),
            },
          ],
        );
      }
    } catch (err) {
      setServerError(
        extractApiError(err, 'Registration failed. Review your details and try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Create Account</Text>
      <Text style={styles.subheading}>
        Choose how you will use AeroGreen.
      </Text>

      {serverError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{serverError}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>Account type</Text>
      <View style={styles.chipRow}>
        {publicTypes.map(([key,label])=>(
          <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:type===key}}
            style={[styles.chip,type===key && styles.chipActive]}
            onPress={()=>setValue('account_type',key,{shouldValidate:true})}>
            <Text style={[styles.chipText,type===key && styles.chipTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.subheading}>{publicTypes.find(item=>item[0]===type)?.[2]}</Text>

      {/* Section 1: Account Credentials */}
      <Text style={styles.sectionLabel}>Account Credentials</Text>

      <Controller
        control={control}
        name="full_name"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Full Name *"
            autoCapitalize="words"
            leftIcon={<User size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.full_name?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Email Address *"
            keyboardType="email-address"
            leftIcon={<Mail size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.email?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="phone"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Mobile Phone (+923001234567) *"
            keyboardType="phone-pad"
            leftIcon={<Phone size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.phone?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Password (min 8 chars, upper, lower, digit) *"
            secureTextEntry
            leftIcon={<Lock size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.password?.message}
          />
        )}
      />

      {passwordValue ? (
        <View style={styles.strengthWrap}>
          <View style={styles.strengthBars}>
            {[1, 2, 3, 4].map(bar => (
              <View
                key={bar}
                style={[
                  styles.strengthBar,
                  bar <= strength.level && { backgroundColor: strength.color },
                ]}
              />
            ))}
          </View>
          <Text style={[styles.strengthText, { color: strength.color }]}>
            {strength.label}
          </Text>
        </View>
      ) : null}

      <Controller
        control={control}
        name="confirm_password"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Confirm Password *"
            secureTextEntry
            leftIcon={<Lock size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.confirm_password?.message}
          />
        )}
      />

      {/* Section 2: Farmer Profile */}
      <Text style={[styles.sectionLabel, styles.sectionGap]}>Location & profile</Text>

      <Text style={styles.fieldCaption}>Province *</Text>
      <View style={styles.chipRow}>
        {PROVINCES.map(prov => {
          const active = selectedProvince === prov;
          return (
            <Pressable
              key={prov}
              onPress={() => setValue('province', prov)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {prov}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Controller
        control={control}
        name="district"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="District (e.g. Faisalabad, Multan) *"
            autoCapitalize="words"
            leftIcon={<MapPin size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.district?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="tehsil_or_city"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Tehsil or City (Optional)"
            autoCapitalize="words"
            leftIcon={<MapPin size={19} color="#6F7D75" strokeWidth={1.8} />}
          />
        )}
      />

      <Controller
        control={control}
        name="village_or_locality"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Village or Locality (Optional)"
            autoCapitalize="words"
            leftIcon={<Home size={19} color="#6F7D75" strokeWidth={1.8} />}
          />
        )}
      />

      {type === 'farmer' && <>
      <Controller
        control={control}
        name="farming_experience_years"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Farming Experience in Years (Optional)"
            keyboardType="numeric"
            leftIcon={<Clock size={19} color="#6F7D75" strokeWidth={1.8} />}
          />
        )}
      />

      <Text style={styles.fieldCaption}>Farm Management Type (Optional)</Text>
      <View style={styles.chipRow}>
        {MANAGEMENT_TYPES.map(mt => {
          const active = selectedMgmt === mt;
          return (
            <Pressable
              key={mt}
              onPress={() => setValue('farm_management_type', mt)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {mt}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.fieldCaption}>Primary Crop Interests (Optional)</Text>
      <View style={styles.chipRow}>
        {CROP_OPTIONS.map(crop => {
          const active = selectedCrops.includes(crop);
          return (
            <Pressable
              key={crop}
              onPress={() => toggleCrop(crop)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {crop}
              </Text>
            </Pressable>
          );
        })}
      </View>

      </>}
      {/* Section 3: Consents */}
      <Text style={[styles.sectionLabel, styles.sectionGap]}>
        Consents &amp; Privacy
      </Text>

      <View style={styles.consentBox}>
        {[
          {
            name: 'accept_terms',
            label: 'I accept the AeroGreen Terms & Conditions *',
            err: errors.accept_terms?.message,
          },
          {
            name: 'accept_privacy',
            label: 'I accept the AeroGreen Privacy Policy *',
            err: errors.accept_privacy?.message,
          },
          {
            name: 'accept_account_processing',
            label: 'I consent to account & field data processing *',
            err: errors.accept_account_processing?.message,
          },
          {
            name: 'optional_data_sharing',
            label: 'Optional: Share anonymized crop analytics to improve regional models',
            err: null,
          },
        ].map(item => (
          <Controller
            key={item.name}
            control={control}
            name={item.name}
            render={({ field: { onChange, value } }) => (
              <AuthCheckbox
                checked={Boolean(value)}
                onToggle={onChange}
                label={item.label}
                error={item.err}
                style={styles.consentItem}
              />
            )}
          />
        ))}

        <Pressable
          onPress={() => navigation.navigate(ROUTES.CONSENT)}
          style={styles.policyLink}
          hitSlop={6}>
          <Text style={styles.policyLinkText}>
            Read full Data &amp; Privacy Summary →
          </Text>
        </Pressable>
      </View>

      <AuthPrimaryButton
        title="Create Account"
        onPress={handleSubmit(onSubmit)}
        loading={submitting}
      />

      <AuthOrDivider label="or" />

      <AuthOutlineButton
        title="Sign In to Existing Account"
        onPress={() => navigation.navigate(ROUTES.LOGIN)}
        icon={<LogIn size={19} color="#146B3A" strokeWidth={1.9} />}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: '#113B26',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 14.5,
    color: '#5B6D62',
    marginTop: 4,
    marginBottom: 18,
  },
  errorBanner: {
    backgroundColor: colors.errorBg,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#F3C7C7',
  },
  errorBannerText: {
    ...typography.captionBold,
    color: colors.error,
  },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#146B3A',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  sectionGap: {
    marginTop: 10,
  },
  fieldCaption: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2C3E34',
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  chip: {
    borderWidth: 1.2,
    borderColor: '#CDD6D0',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.round,
    paddingHorizontal: 13,
    paddingVertical: 7,
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: {
    backgroundColor: '#146B3A',
    borderColor: '#146B3A',
  },
  chipText: {
    fontSize: 13,
    color: '#2C3E34',
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  strengthWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -6,
    marginBottom: 14,
  },
  strengthBars: {
    flexDirection: 'row',
    flex: 1,
    marginRight: 10,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DCE4DE',
    marginRight: 4,
  },
  strengthText: {
    fontSize: 12,
    fontWeight: '700',
  },
  consentBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#DCE4DE',
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 20,
  },
  consentItem: {
    marginBottom: 12,
  },
  policyLink: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ECF1ED',
  },
  policyLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#146B3A',
  },
});

export default SignupScreen;
