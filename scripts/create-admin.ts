import fs from 'fs';

function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function readEnvApiKey(): string | null {
  if (process.env.VITE_FIREBASE_API_KEY) return process.env.VITE_FIREBASE_API_KEY;
  if (!fs.existsSync('.env')) return null;
  const lines = fs.readFileSync('.env', 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^VITE_FIREBASE_API_KEY=(.+)$/);
    if (match) return match[1].trim();
  }
  return null;
}

async function createAdmin() {
  const args = process.argv.slice(2);
  const email = (args[0] || '').trim().toLowerCase();
  const password = args[1];

  if (!email || !password) {
    console.log('Usage: npm run create-admin <email> <password>');
    process.exit(1);
  }

  const projectId = 'messsync-cu';
  const apiKey = readEnvApiKey();
  if (!apiKey) {
    throw new Error('VITE_FIREBASE_API_KEY not found in environment or .env');
  }

  const configPath = '/Users/jiviteshgarg/.config/configstore/firebase-tools.json';
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-tools.json not found. Run firebase login first.');
  }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const token = config.tokens?.access_token;
  if (!token) {
    throw new Error('No access_token found in firebase-tools.json');
  }

  console.log(`Provisioning administrator account for ${email}...`);

  let localId: string | undefined;

  // 1. Check if user already exists via Identity Toolkit Admin API
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: [email] }),
    }
  );
  if (lookupRes.ok) {
    const lookupData: any = await lookupRes.json();
    if (lookupData.users && lookupData.users.length > 0) {
      localId = lookupData.users[0].localId;
      console.log(`   Existing Auth user found (UID: ${localId}). Updating admin role...`);
    }
  }

  // 2. Otherwise create user via Firebase Auth
  if (!localId) {
    const signUpRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          returnSecureToken: true,
        }),
      }
    );
    const signUpData: any = await signUpRes.json();
    if (!signUpRes.ok || !signUpData.localId) {
      throw new Error(`Firebase Auth error: ${signUpData.error?.message || JSON.stringify(signUpData)}`);
    }
    localId = signUpData.localId;
    console.log(`   Auth user created (UID: ${localId})`);
  }

  // 3. Grant admin role in Firestore /users/{uid}
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const userPayload = {
    role: 'admin',
    email,
    name: 'Mess Administrator',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const firestoreRes = await fetch(`${baseUrl}/users/${localId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: toFirestoreValue(userPayload).mapValue.fields }),
  });

  if (!firestoreRes.ok) {
    throw new Error(`Firestore role write failed: ${firestoreRes.status} ${await firestoreRes.text()}`);
  }

  console.log(`\nDone! ${email} (UID: ${localId}) has role 'admin' in Firestore /users/${localId}.`);
  console.log('Log in at: https://messsync-cu.web.app/admin');
}

createAdmin().catch((err) => {
  console.error('Failed to provision admin:', err.message);
  process.exit(1);
});
