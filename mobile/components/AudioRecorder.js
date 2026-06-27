import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';

export default function AudioRecorder({ onSend, onCancel }) {
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    (async () => {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      startRecording();
    })();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
      setIsRecording(true);
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
    } catch (e) {
      console.log('Failed to start recording', e);
    }
  };

  const stopRecording = async (send = true) => {
    if (!recording) return;
    clearInterval(timerRef.current);
    setIsRecording(false);
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      if (send && uri) {
        onSend(uri, seconds);
      } else {
        onCancel();
      }
    } catch (e) {
      console.log(e);
    }
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => stopRecording(false)} style={styles.cancelBtn}>
        <Ionicons name="close" size={24} color="#e74c3c" />
      </TouchableOpacity>
      <View style={styles.recordingInfo}>
        <View style={styles.pulse} />
        <Text style={styles.time}>{formatTime(seconds)}</Text>
      </View>
      <TouchableOpacity onPress={() => stopRecording(true)} style={styles.sendBtn}>
        <Ionicons name="send" size={24} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f7f7f7', padding: 10,
    borderTopWidth: 1, borderTopColor: '#ddd',
  },
  cancelBtn: { padding: 10 },
  recordingInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  pulse: {
    width: 12, height: 12, borderRadius: 6,
    backgroundColor: '#e74c3c', marginRight: 10,
  },
  time: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  sendBtn: {
    backgroundColor: '#667eea', width: 45, height: 45,
    borderRadius: 23, justifyContent: 'center', alignItems: 'center',
  },
});