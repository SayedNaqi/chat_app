import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

export default function HomeScreen({ navigation }) {
  const { user, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('chats');

  useEffect(() => {
    loadData();
    const socket = connectSocket();
    socket.emit('user-online', user.id);
    socket.on('online-status', (users) => setOnlineUsers(users));
    return () => disconnectSocket();
  }, []);

  const loadData = async () => {
    try {
      const [usersData, groupsData] = await Promise.all([
        api.getUsers(),
        api.getGroups(user.id)
      ]);
      setUsers(usersData.filter(u => u.id !== user.id));
      setGroups(groupsData);
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  const renderUser = ({ item }) => {
    const isOnline = onlineUsers.includes(item.id);
    return (
      <TouchableOpacity
        style={styles.userItem}
        onPress={() => navigation.navigate('Chat', { user: item })}
      >
        <View style={[styles.avatar, { backgroundColor: item.avatarColor }]}>
          <Text style={styles.avatarText}>{item.displayName.charAt(0)}</Text>
          {isOnline && <View style={styles.onlineDot} />}
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.displayName}</Text>
          <Text style={styles.userUsername}>@{item.username}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderGroup = ({ item }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => navigation.navigate('GroupChat', { group: item })}
    >
      <View style={[styles.avatar, { backgroundColor: item.avatarColor }]}>
        <Ionicons name="people" size={24} color="white" />
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name}</Text>
        <Text style={styles.userUsername}>سازنده: {item.creatorName}</Text>
      </View>
    </TouchableOpacity>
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
        <View>
          <Text style={styles.headerTitle}>💬 چت‌اپ</Text>
          <Text style={styles.headerSubtitle}>خوش آمدید، {user.displayName}</Text>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {activeTab === 'groups' && (
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.navigate('CreateGroup')}
            >
              <Ionicons name="add" size={24} color="white" />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.iconBtn} onPress={loadData}>
            <Ionicons name="refresh" size={22} color="white" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>خروج</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'chats' && styles.activeTab]}
          onPress={() => setActiveTab('chats')}
        >
          <Text style={[styles.tabText, activeTab === 'chats' && styles.activeTabText]}>
            چت‌های خصوصی ({users.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'groups' && styles.activeTab]}
          onPress={() => setActiveTab('groups')}
        >
          <Text style={[styles.tabText, activeTab === 'groups' && styles.activeTabText]}>
            گروه‌ها ({groups.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'chats' ? (
        users.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyText}>هنوز کاربری ثبت‌نام نکرده</Text>
          </View>
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            renderItem={renderUser}
            contentContainerStyle={styles.list}
          />
        )
      ) : (
        groups.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyText}>هنوز گروهی ندارید</Text>
            <TouchableOpacity
              style={styles.createGroupBtn}
              onPress={() => navigation.navigate('CreateGroup')}
            >
              <Text style={styles.createGroupBtnText}>+ ساخت گروه جدید</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={groups}
            keyExtractor={(item) => item.id}
            renderItem={renderGroup}
            contentContainerStyle={styles.list}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#667eea', padding: 20, paddingTop: 50,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  headerTitle: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  headerSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 },
  iconBtn: { padding: 8, marginRight: 5 },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 15, paddingVertical: 8, borderRadius: 8,
  },
  logoutText: { color: 'white', fontWeight: 'bold' },
  tabs: {
    flexDirection: 'row', backgroundColor: 'white',
    borderBottomWidth: 1, borderBottomColor: '#ddd',
  },
  tab: {
    flex: 1, paddingVertical: 15, alignItems: 'center',
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  activeTab: { borderBottomColor: '#667eea' },
  tabText: { color: '#666', fontSize: 14 },
  activeTabText: { color: '#667eea', fontWeight: 'bold' },
  list: { padding: 10 },
  userItem: {
    backgroundColor: 'white', flexDirection: 'row', alignItems: 'center',
    padding: 15, borderRadius: 12, marginBottom: 8,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, elevation: 2,
  },
  avatar: {
    width: 55, height: 55, borderRadius: 28,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  avatarText: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  onlineDot: {
    position: 'absolute', bottom: 2, right: 2,
    width: 14, height: 14, backgroundColor: '#2ecc71',
    borderRadius: 7, borderWidth: 2, borderColor: 'white',
  },
  userInfo: { flex: 1 },
  userName: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  userUsername: { fontSize: 13, color: '#888', marginTop: 2 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyIcon: { fontSize: 60, marginBottom: 10 },
  emptyText: { color: '#888', fontSize: 16 },
  createGroupBtn: {
    marginTop: 20, backgroundColor: '#667eea',
    paddingHorizontal: 25, paddingVertical: 12, borderRadius: 25,
  },
  createGroupBtnText: { color: 'white', fontWeight: 'bold' },
});