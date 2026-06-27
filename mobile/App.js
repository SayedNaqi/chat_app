import 'react-native-gesture-handler';  // ⚠️ اولین خط!
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import ChatScreen from './screens/ChatScreen';
import GroupChatScreen from './screens/GroupChatScreen';
import CreateGroupScreen from './screens/CreateGroupScreen';
import * as Notifications from 'expo-notifications';

const Stack = createStackNavigator();

function AppNavigator() {
  const { user, loading } = useAuth();

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(notif => {
      console.log('Notification:', notif);
    });
    return () => sub.remove();
  }, []);

  if (loading) return null;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!user ? (
        <Stack.Screen name="Auth" component={AuthScreen} />
      ) : (
        <>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Chat" component={ChatScreen} />
          <Stack.Screen name="GroupChat" component={GroupChatScreen} />
          <Stack.Screen name="CreateGroup" component={CreateGroupScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}