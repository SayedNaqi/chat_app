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

export default function ChatScreen({ route }) {
  const { user } = useAuth();
  const { user: chatUser } = route.params;
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    loadMessages();
    const socket = getSocket();
    const handler = (msg) => {
      if (
        (msg.sender_id === chatUser.id && msg.receiver_id === user.id) ||
        (msg.sender_id === user.id && msg.receiver_id === chatUser.id)
      ) {
        setMessages((prev) => GiftedChat.append(prev, [formatMessage(msg)]));
      }
    };
    socket.on('new-message', handler);
    return () => socket.off('new-message', handler);
  }, []);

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
        text: `🎤 پیام صوتی (${msg.duration || 0} ثانیه)`,
      };
    }
    return { ...base, text: msg.content };
  };

  const loadMessages = async () => {
    try {
      const data = await api.getMessages(user.id, chatUser.id);
      setMessages(data.map(formatMessage).reverse());
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  const onSend = useCallback((newMessages = []) => {
    const socket = getSocket();
    const msg = newMessages[0];
    socket.emit('send-message', {
      senderId: user.id, receiverId: chatUser.id,
      content: msg.text, type: 'text'
    });
  }, [user.id, chatUser.id]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('دسترسی به گالری رد شد');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!result.canceled) {
      await sendImage(result.assets[0].uri);
    }
  };

  const sendImage = async (uri) => {
    try {
      Alert.alert('در حال ارسال...');
      const uploadRes = await api.uploadFile(uri, 'image');
      if (uploadRes.success) {
        const socket = getSocket();
        socket.emit('send-message', {
          senderId: user.id, receiverId: chatUser.id,
          content: '📷 عکس', type: 'image', fileUrl: uploadRes.url
        });
      }
    } catch (e) {
      Alert.alert('خطا در ارسال عکس');
    }
  };

  const sendAudio = async (uri, duration) => {
    setRecording(false);
    try {
      const uploadRes = await api.uploadFile(uri, 'audio');
      if (uploadRes.success) {
        const socket = getSocket();
        socket.emit('send-message', {
          senderId: user.id, receiverId: chatUser.id,
          content: '🎤 پیام صوتی', type: 'audio',
          fileUrl: uploadRes.url, duration
        });
      }
    } catch (e) {
      Alert.alert('خطا در ارسال صدا');
    }
  };

  const renderActions = (props) => (
    <Actions
      {...props}
      options={{
        '📷 گالری': pickImage,
        '📸 دوربین': async () => {
          const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
          if (!result.canceled) await sendImage(result.assets[0].uri);
        },
        '❌ لغو': () => {},
      }}
      icon={() => <Ionicons name="attach" size={26} color="#667eea" />}
      containerStyle={styles.actionsBtn}
    />
  );

  const renderInputToolbar = (props) => {
    if (recording) return null;
    return <InputToolbar {...props} containerStyle={styles.inputToolbar} />;
  };

  const renderSend = (props) => (
    <View style={{ flexDirection: 'row' }}>
      <TouchableOpacity
        onPress={async () => {
          const { status } = await Audio.requestPermissionsAsync();
          if (status === 'granted') setRecording(true);
          else Alert.alert('دسترسی میکروفون رد شد');
        }}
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

  const renderBubble = (props) => (
    <Bubble
      {...props}
      wrapperStyle={{
        right: { backgroundColor: '#dcf8c6' },
        left: { backgroundColor: 'white' },
      }}
    />
  );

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
        <View style={[styles.avatar, { backgroundColor: chatUser.avatarColor }]}>
          <Text style={styles.avatarText}>{chatUser.displayName.charAt(0)}</Text>
        </View>
        <View>
          <Text style={styles.headerName}>{chatUser.displayName}</Text>
          <Text style={styles.headerUsername}>@{chatUser.username}</Text>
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
          onSend={(msgs) => onSend(msgs)}
          user={{ _id: user.id }}
          renderBubble={renderBubble}
          renderInputToolbar={renderInputToolbar}
          renderSend={renderSend}
          renderActions={renderActions}
          placeholder="پیام خود را بنویسید..."
          alwaysShowSend
          isAnimated
          timeFormat="HH:mm"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e5ddd5' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#667eea', padding: 15, paddingTop: 45,
    flexDirection: 'row', alignItems: 'center',
  },
  avatar: {
    width: 45, height: 45, borderRadius: 23,
    justifyContent: 'center', alignItems: 'center', marginLeft: 10,
  },
  avatarText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  headerName: { color: 'white', fontSize: 17, fontWeight: 'bold' },
  headerUsername: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  inputToolbar: {
    backgroundColor: 'white', borderTopWidth: 1,
    borderTopColor: '#ddd', padding: 5,
  },
  actionsBtn: { marginBottom: 5 },
  micBtn: {
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 10,
  },
  sendBtn: {
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#667eea', width: 40, height: 40,
    borderRadius: 20, marginHorizontal: 5,
  },
});