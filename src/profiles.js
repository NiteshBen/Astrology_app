import { onAuthStateChanged } from 'firebase/auth'
import { collection, connectFirestoreEmulator, doc, getFirestore, onSnapshot, runTransaction } from 'firebase/firestore'
import { app, auth, emulatorUrl } from './firebase-client.js'
import { t } from './language.js'

export function setupProfiles({ getBirth, openBirth, clearBirth }) {
  const db = getFirestore(app)
  if (emulatorUrl) connectFirestoreEmulator(db, new URL(emulatorUrl).hostname, 8080)
  const section = document.querySelector('#profiles')
  const field = id => section.querySelector('#profile-' + id)
  const select = field('select')
  const name = field('name')
  let uid, stop, opened, records = new Map(), busy = false, message = ''
  function status(text) {
    message = text
    field('status').textContent = t(text)
  }
  function render() {
    const selected = select.value
    select.replaceChildren(new Option(t('Select a profile'), ''))
    for (const [id, value] of records) select.add(new Option(value.name, id))
    select.value = selected
    field('open').disabled = field('delete').disabled = busy || !records.has(select.value)
    field('update').hidden = !opened
    field('save').disabled = field('update').disabled = select.disabled = name.disabled = busy
    status(message)
  }
  onAuthStateChanged(auth, user => {
    stop?.()
    if (uid) clearBirth()
    uid = user?.uid
    opened = null
    busy = false
    records.clear()
    name.value = ''
    status('')
    render()
    section.hidden = !uid
    if (!uid) return
    const owner = uid
    stop = onSnapshot(collection(db, 'users', uid, 'profiles'), snap => {
      if (uid !== owner) return
      records = new Map(snap.docs.map(d => [d.id, d.data()]))
      render()
    }, () => { if (uid === owner) status('Saved profiles are unavailable.') })
  })
  select.onchange = render
  field('open').onclick = () => {
    const record = records.get(select.value)
    if (!record) return
    opened = { id: select.value, revision: record.revision }
    name.value = record.name
    openBirth(record)
    status('Profile opened. Edit the birth form and generate the chart before updating.')
    render()
  }
  async function write(mode) {
    if (busy || !uid || auth.currentUser?.uid !== uid) return
    const owner = uid
    const birth = getBirth()
    const label = name.value.trim()
    if (mode !== 'delete' && (!birth || !label)) {
      status('Generate the chart and enter a profile name before saving.')
      return
    }
    let ref, revision
    const profiles = collection(db, 'users', owner, 'profiles')
    if (mode === 'new') ref = doc(profiles)
    else {
      const id = mode === 'update' ? opened?.id : select.value
      revision = mode === 'update' ? opened?.revision : records.get(id)?.revision
      if (!id || !revision) return
      ref = doc(profiles, id)
    }
    if (mode === 'delete' && !window.confirm(t('Delete this saved profile?') + ' ' + records.get(ref.id).name)) return
    busy = true
    render()
    try {
      await runTransaction(db, async tx => {
        const previous = await tx.get(ref)
        if (previous.data()?.revision !== revision) throw new Error('profile-changed')
        if (mode === 'delete') tx.delete(ref)
        else tx.set(ref, { ...birth, name: label, convention: 'lahiri-mean-whole-sign-v1', revision: (revision || 0) + 1 })
      })
      if (uid !== owner) return
      if (mode === 'delete') {
        if (opened?.id === ref.id) { opened = null; name.value = ''; clearBirth() }
        status('Profile deleted.')
      } else {
        opened = { id: ref.id, revision: (revision || 0) + 1 }
        status('Profile saved.')
      }
    } catch (error) {
      if (uid === owner) status(error.message === 'profile-changed' ? 'Profile changed. Reopen the latest version.' : 'Could not save the change. Please try again.')
    } finally {
      if (uid === owner) { busy = false; render() }
    }
  }
  field('save').onclick = () => write('new')
  field('update').onclick = () => write('update')
  field('delete').onclick = () => write('delete')
  return render
}
