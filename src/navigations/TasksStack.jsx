import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import AddTaskScreen from '../screens/tasks/AddTaskScreen';
import TaskDetailsScreen from '../screens/tasks/TaskDetailsScreen';
import TasksScreen from '../screens/tasks/TasksScreen';

const Stack = createNativeStackNavigator();

export function TasksStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.TASKS} component={TasksScreen} />
      <Stack.Screen name={ROUTES.ADD_TASK} component={AddTaskScreen} />
      <Stack.Screen name={ROUTES.TASK_DETAILS} component={TaskDetailsScreen} />
    </Stack.Navigator>
  );
}

export default TasksStack;
