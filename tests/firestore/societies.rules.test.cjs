const { before, beforeEach, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} = require('@firebase/rules-unit-testing');
const {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where
} = require('firebase/firestore');

const PROJECT_ID = 'churchhub-societies-rules-test';
const CHURCH_ID = 'test-church';
const RULES = fs.readFileSync('firestore.rules', 'utf8');

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: RULES }
  });

  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();

    await setDoc(doc(db, 'churches', CHURCH_ID), {
      name: 'Test Church',
      adminEmail: 'owner@example.com',
      adminEmails: ['team@example.com']
    });

    await setDoc(doc(db, 'churches', CHURCH_ID, 'societies', 'active'), {
      name: 'Legion of Mary',
      active: true
    });

    await setDoc(doc(db, 'churches', CHURCH_ID, 'societies', 'inactive'), {
      name: 'Christian Mothers',
      active: false
    });
  });
});

beforeEach(async () => {
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();

    await setDoc(doc(db, 'churches', CHURCH_ID, 'societies', 'active'), {
      name: 'Legion of Mary',
      active: true
    });

    await setDoc(doc(db, 'churches', CHURCH_ID, 'societies', 'inactive'), {
      name: 'Christian Mothers',
      active: false
    });
  });
});

after(async () => {
  if (env) await env.cleanup();
});

const societyRef = (db, id) =>
  doc(db, 'churches', CHURCH_ID, 'societies', id);

test('public users can read active societies', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(societyRef(db, 'active')));
});

test('public users cannot read inactive societies', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(societyRef(db, 'inactive')));
});

test('public users can query active societies only', async () => {
  const db = env.unauthenticatedContext().firestore();
  const activeQuery = query(
    collection(db, 'churches', CHURCH_ID, 'societies'),
    where('active', '==', true)
  );

  const result = await assertSucceeds(getDocs(activeQuery));
  assert.equal(result.size, 1);
});

test('public users cannot list all societies', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(
    getDocs(collection(db, 'churches', CHURCH_ID, 'societies'))
  );
});

test('public users cannot write societies', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(
    setDoc(societyRef(db, 'public-write'), {
      name: 'Unauthorised Society',
      active: true
    })
  );
});

test('church owner can read inactive societies and manage societies', async () => {
  const db = env.authenticatedContext('owner-user', {
    email: 'owner@example.com'
  }).firestore();

  await assertSucceeds(getDoc(societyRef(db, 'inactive')));
  await assertSucceeds(updateDoc(societyRef(db, 'active'), {
    name: 'Legion of Mary Updated'
  }));
});

test('authorised team administrator can manage societies', async () => {
  const db = env.authenticatedContext('team-user', {
    email: 'team@example.com'
  }).firestore();

  await assertSucceeds(updateDoc(societyRef(db, 'active'), {
    active: false
  }));
});

test('super administrator can manage societies', async () => {
  const db = env.authenticatedContext('super-user', {
    email: 'asareg365@gmail.com'
  }).firestore();

  await assertSucceeds(updateDoc(societyRef(db, 'inactive'), {
    active: true
  }));
});

test('ordinary authenticated user cannot manage societies', async () => {
  const db = env.authenticatedContext('ordinary-user', {
    email: 'member@example.com'
  }).firestore();

  await assertFails(getDoc(societyRef(db, 'inactive')));
  await assertFails(updateDoc(societyRef(db, 'active'), {
    name: 'Unauthorised Change'
  }));
});

test('authenticated user without email cannot manage societies', async () => {
  const db = env.authenticatedContext('no-email-user').firestore();

  await assertFails(getDoc(societyRef(db, 'inactive')));
  await assertFails(updateDoc(societyRef(db, 'active'), {
    name: 'Unauthorised Change'
  }));
});

test('church owner can update the parent church document', async () => {
  const db = env.authenticatedContext('owner-user', {
    email: 'owner@example.com'
  }).firestore();

  await assertSucceeds(
    updateDoc(doc(db, 'churches', CHURCH_ID), {
      name: 'Updated Test Church'
    })
  );
});

test('ordinary authenticated user cannot update the parent church document', async () => {
  const db = env.authenticatedContext('ordinary-user', {
    email: 'member@example.com'
  }).firestore();

  await assertFails(
    updateDoc(doc(db, 'churches', CHURCH_ID), {
      name: 'Unauthorised Church Change'
    })
  );
});
