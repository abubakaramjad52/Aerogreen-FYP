import {feedback} from './feedback';
import { PermissionsAndroid, Platform } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { validateSelectedPlantImage } from './imageValidation';

const PICKER_OPTIONS = {
  mediaType: 'photo',
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 0.85,
  includeBase64: false,
  saveToPhotos: false,
};

async function ensureCameraPermission() {
  if (Platform.OS !== 'android') {
    return true;
  }
  try {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
      title: 'AeroGreen Camera Permission',
      message:
        'AI Crop Doctor needs camera access to capture clear photos of plant leaves, stems, or fruits.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    });
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

function handlePickerResponse(response) {
  if (response.didCancel) {
    return null;
  }
  if (response.errorCode) {
    const msg =
      response.errorCode === 'camera_unavailable'
        ? 'Camera is not available on this device. Please use Upload from Gallery instead.'
        : response.errorCode === 'permission'
        ? 'Permission was denied. Enable Camera or Photos permission in device settings.'
        : response.errorMessage || 'Could not acquire plant image.';
    feedback.error('Image Capture Error', msg);
    return null;
  }

  const asset = response.assets?.[0];
  const check = validateSelectedPlantImage(asset);
  if (!check.valid) {
    feedback.warning('Invalid Image', check.error);
    return null;
  }
  return asset;
}

export async function capturePlantPhotoFromCamera() {
  const allowed = await ensureCameraPermission();
  if (!allowed) {
    feedback.warning(
      'Camera Permission Required',
      'Camera access was denied. Grant camera permission in Android Settings or select an image from Gallery.',
    );
    return null;
  }
  const response = await launchCamera(PICKER_OPTIONS);
  return handlePickerResponse(response);
}

export async function pickPlantPhotoFromGallery() {
  const response = await launchImageLibrary(PICKER_OPTIONS);
  return handlePickerResponse(response);
}
