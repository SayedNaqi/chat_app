import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { GiftedChat, Bubble, InputToolbar, Send, Actions } from 'react-native-gifted-chat';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { api, API_URL } from '../services/api';
import { getSocket } from '../services/socket';
import AudioRecorder from '../components/AudioRecorder';

export default function GroupChatScreen({ route, navigation }) {
  const { user } = useAuth();
  const { group } = route.params;
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    loadData();
    const socket = getSocket();
    socket.emit('join-group', group.id);

    const handler = (msg) => {
      if (msg.group_id === group.id) {
        setMessages((prev) => GiftedChat.append(prev, [formatMessage(msg)]));
      }
    };
    socket.on('new-group-message', handler);

    return () => {
      socket.emit('leave-group', group.id);
      socket.off('new-group-message', handler);
    };
  }, []);

  const loadData = async () => {
    try {
      const msgs = await api.getGroupMessages(group.id);
      const mems = await api.getGroupMembers(group.id);
      setMessages(msgs.map(formatMessage).reverse());
      setMembers(mems);
    } catch (e) { 
      console.log(e); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatMessage = (msg) => {
    const base = {
      _id: msg.id,
      createdAt: new Date(msg.created_at),
      user: { _id: msg.sender_id, name: msg.display_name },
    };
    if (msg.type === 'image') {
      return { ...base, image: API_URL + msg.file_url };
    } else if (msg.type === 'audio') {
      return {
        ...base,
        audio: API_URL + msg.file_url,
        text: '🎤 پیام صوتی (' + (msg.duration || 0) + ' ثانیه)',
      };
    }
    return { ...base, text: msg.content };
  };

  const onSend = useCallback((newMessages = []) => {
    const socket = getSocket();
    const msg = newMessages[0];
    socket.emit('send-group-message', {
      senderId: user.id,
      groupId: group.id,
      content: msg.text,
      type: 'text'
    });
  }, [user.id, group.id]);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('دسترسی رد شد');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
      if (!result.canceled && result.assets && result.assets[0]) {
        await sendImage(result.assets[0].uri);
      }
    } catch (e) {
      console.log('Pick image error:', e);
    }
  };

  const sendImage = async (uri) => {
    try {
      const uploadRes = await api.uploadFile(uri, 'image');
      if (uploadRes.success) {
        const socket = getSocket();
        socket.emit('send-group-message', {
          senderId: user.id,
          groupId: group.id,
          content: '📷 عکس',
          type: 'image',
          fileUrl: uploadRes.url
        });
      }
    } catch (e) {
      Alert.alert('خطا در ارسال');
    }
  };

  const sendAudio = async (uri, duration) => {
    setRecording(false);
    try {
      const uploadRes = await api.uploadFile(uri, 'audio');
      if (uploadRes.success) {
        const socket = getSocket();
        socket.emit('send-group-message', {
          senderId: user.id,
          groupId: group.id,
          content: '🎤 پیام صوتی',
          type: 'audio',
          fileUrl: uploadRes.url,
          duration: duration
        });
      }
    } catch (e) {
      Alert.alert('خطا در ارسال صدا');
    }
  };

  const handleCameraPress = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!result.canceled && result.assets && result.assets[0]) {
        await sendImage(result.assets[0].uri);
      }
    } catch (e) {
      console.log('Camera error:', e);
    }
  };

  const handleMicPress = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status === 'granted') {
        setRecording(true);
      } else {
        Alert.alert('دسترسی میکروفون رد شد');
      }
    } catch (e) {
      console.log('Mic error:', e);
    }
  };

  const renderActions = (props) => {
    const options = {
      '📷 گالری': pickImage,
      '📸 دوربین': handleCameraPress,
      '❌ لغو': () => {}
    };
    return (
      <Actions
        {...props}
        options={options}
        icon={() => <Ionicons name="attach" size={26} color="#667eea" />}
      />
    );
  };

  const renderInputToolbar = (props) => {
    if (recording) return null;
    return <InputToolbar {...props} containerStyle={styles.inputToolbar} />;
  };

  const renderSend = (props) => {
    return (
      <View style={{ flexDirection: 'row' }}>
        <TouchableOpacity
          onPress={handleMicPress}
          style={styles.micBtn}
        >
          <Ionicons name="mic" size={22} color="#667eea" />
        </TouchableOpacity>
        <Send {...props}>
          <View style={styles.sendBtn}>
            <Ionicons name="send" size={22} color="white" />
          </View>
        </Send>
      </View>
    );
  };

  const renderBubble = (props) => {
    return (
      <Bubble
        {...props}
        wrapperStyle={{
          right: { backgroundColor: '#dcf8c6' },
          left: { backgroundColor: 'white' },
        }}
      />
    );
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: group.avatarColor }]}>
          <Ionicons name="people" size={24} color="white" />
        </View>
        <View>
          <Text style={styles.headerName}>{group.name}</Text>
          <Text style={styles.headerUsername}>{members.length} عضو</Text>
        </View>
      </View>

      {recording ? (
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <AudioRecorder
            onSend={sendAudio}
            onCancel={() => setRecording(false)}
          />
        </View>
      ) : (
        <GiftedChat
          messages={messages}
          onSend={onSend}
          user={{ _id: user.id }}
          renderBubble={renderBubble}
          renderInputToolbar={renderInputToolbar}
          renderSend={renderSend}
          renderActions={renderActions}
          placeholder="پیام گروهی..."
          alwaysShowSend
          isAnimated
          timeFormat="HH:mm"
          showUserAvatar
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e5ddd5' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#667eea',
    padding: 15,
    paddingTop: 45,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 45,
    height: 45,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  headerName: { color: 'white', fontSize: 17, fontWeight: 'bold' },
  headerUsername: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  inputToolbar: {
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#ddd',
    padding: 5,
  },
  micBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  sendBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#667eea',
    width: 40,
    height: 40,
    borderRadius: 20,
    marginHorizontal: 5,
  },
});