import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  FlatList, StyleSheet, Alert, ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function CreateGroupScreen({ navigation }) {
  const { user } = useAuth();
  const [groupName, setGroupName] = useState('');
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    try {
      const data = await api.getUsers();
      setUsers(data.filter(u => u.id !== user.id));
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  const toggleSelect = (id) => {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const createGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert('خطا', 'نام گروه الزامی است');
      return;
    }
    if (selected.length === 0) {
      Alert.alert('خطا', 'حداقل یک عضو انتخاب کنید');
      return;
    }
    setCreating(true);
    try {
      const res = await api.createGroup(groupName, user.id, selected);
      if (res.success) {
        Alert.alert('موفق', 'گروه ساخته شد', [
          { text: 'باشه', onPress: () => navigation.goBack() }
        ]);
      } else {
        Alert.alert('خطا', res.error || 'ساخت گروه ناموفق');
      }
    } catch (e) {
      Alert.alert('خطا', 'اتصال برقرار نشد');
    } finally {
      setCreating(false);
    }
  };

  const renderUser = ({ item }) => {
    const isSelected = selected.includes(item.id);
    return (
      <TouchableOpacity
        style={[styles.userItem, isSelected && styles.selectedItem]}
        onPress={() => toggleSelect(item.id)}
      >
        <View style={[styles.avatar, { backgroundColor: item.avatarColor }]}>
          <Text style={styles.avatarText}>{item.displayName.charAt(0)}</Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.displayName}</Text>
          <Text style={styles.userUsername}>@{item.username}</Text>
        </View>
        {isSelected && <Ionicons name="checkmark-circle" size={28} color="#667eea" />}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ساخت گروه جدید</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.nameInput}>
        <TextInput
          style={styles.input}
          placeholder="نام گروه"
          value={groupName}
          onChangeText={setGroupName}
          placeholderTextColor="#999"
        />
      </View>

      <Text style={styles.sectionTitle}>
        انتخاب اعضا ({selected.length})
      </Text>

      {loading ? (
        <ActivityIndicator size="large" color="#667eea" style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          renderItem={renderUser}
          contentContainerStyle={{ padding: 10 }}
        />
      )}

      <TouchableOpacity
        style={[styles.createBtn, (creating || selected.length === 0) && styles.disabledBtn]}
        onPress={createGroup}
        disabled={creating || selected.length === 0}
      >
        <Text style={styles.createBtnText}>
          {creating ? 'در حال ساخت...' : `ساخت گروه (${selected.length} عضو)`}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    backgroundColor: '#667eea', padding: 15, paddingTop: 50,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  headerTitle: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  nameInput: { padding: 15, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#ddd' },
  input: {
    backgroundColor: '#f5f5f5', padding: 12, borderRadius: 10, fontSize: 16,
  },
  sectionTitle: {
    padding: 15, fontSize: 14, fontWeight: 'bold', color: '#666',
  },
  userItem: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: 10, marginBottom: 6,
  },
  selectedItem: { backgroundColor: '#eef0ff' },
  avatar: {
    width: 45, height: 45, borderRadius: 23,
    justifyContent: 'center', alignItems: 'center', marginRight: 10,
  },
  avatarText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  userInfo: { flex: 1 },
  userName: { fontSize: 15, fontWeight: 'bold', color: '#333' },
  userUsername: { fontSize: 12, color: '#888', marginTop: 2 },
  createBtn: {
    backgroundColor: '#667eea', padding: 15, margin: 15,
    borderRadius: 12, alignItems: 'center',
  },
  disabledBtn: { opacity: 0.5 },
  createBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});