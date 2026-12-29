// AeroGreen Doctor4 integration
import {CareScreen} from '../components/doctor4/Care';
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import AnalysisResult from '../screens/MainScreens/CropDoctor/AnalysisResult';
import CropDoctor from '../screens/MainScreens/CropDoctor/CropDoctor';
import DeficiencyDetails from '../screens/MainScreens/CropDoctor/DeficiencyDetails';
import DiseaseDetails from '../screens/MainScreens/CropDoctor/DiseaseDetails';
import ImagePreview from '../screens/MainScreens/CropDoctor/ImagePreview';
import ReportDetails from '../screens/MainScreens/CropDoctor/ReportDetails';
import ScanHistory from '../screens/MainScreens/CropDoctor/ScanHistory';

const Stack = createNativeStackNavigator();

export function CropDoctorStack() {
  return (
    <Stack.Navigator
      initialRouteName={ROUTES.CROP_DOCTOR_HOME}
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name={ROUTES.CROP_DOCTOR_HOME} component={CropDoctor} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_PREVIEW} component={ImagePreview} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_RESULT} component={AnalysisResult} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_DISEASE} component={DiseaseDetails} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_DEFICIENCY} component={DeficiencyDetails} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_HISTORY} component={ScanHistory} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_REPORT_DETAILS} component={ReportDetails} />
    <Stack.Screen name="DoctorPlans4" component={CareScreen}/>
      <Stack.Screen name="DoctorLibrary4" component={CareScreen}/>
    </Stack.Navigator>
  );
}

export default CropDoctorStack;
