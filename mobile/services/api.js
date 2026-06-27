// ⚠️ IP کامپیوتر خود را اینجا وارد کنید
const API_URL = 'http://192.168.100.17:3000';

export const api = {
  async signup(username, password, displayName) {
    const res = await fetch(`${API_URL}/api/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, displayName })
    });
    return res.json();
  },

  async login(username, password) {
    const res = await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return res.json();
  },

  async savePushToken(userId, token) {
    await fetch(`${API_URL}/api/push-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, token })
    });
  },

  async getUsers() {
    const res = await fetch(`${API_URL}/api/users`);
    return res.json();
  },

  async getMessages(user1, user2) {
    const res = await fetch(`${API_URL}/api/messages/${user1}/${user2}`);
    return res.json();
  },

  async uploadFile(uri, type = 'image') {
    const formData = new FormData();
    const filename = uri.split('/').pop();
    const ext = filename.split('.').pop();
    const mime = type === 'audio' ? 'audio/m4a' : `image/${ext}`;
    formData.append('file', {
      uri, name: filename, type: mime
    });
    const res = await fetch(`${API_URL}/api/upload`, {
      method: 'POST', body: formData,
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.json();
  },

  async createGroup(name, createdBy, memberIds) {
    const res = await fetch(`${API_URL}/api/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, createdBy, memberIds })
    });
    return res.json();
  },

  async getGroups(userId) {
    const res = await fetch(`${API_URL}/api/groups/${userId}`);
    return res.json();
  },

  async getGroupMembers(groupId) {
    const res = await fetch(`${API_URL}/api/groups/${groupId}/members`);
    return res.json();
  },

  async getGroupMessages(groupId) {
    const res = await fetch(`${API_URL}/api/groups/${groupId}/messages`);
    return res.json();
  },
};

export { API_URL };