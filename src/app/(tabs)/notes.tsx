import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppStore } from '../../store/useAppStore';
import {
  createNote,
  createNoteFolder,
  deleteNote,
  deleteNoteFolder,
  updateNote,
} from '../../services/dataService';
import { NoteRow } from '../../db/schema';
import { ScreenShell } from '../../components/ScreenShell';
import { getTheme } from '../../theme/themes';

export default function NotesScreen() {
  const folders = useAppStore((s) => s.noteFolders);
  const notes = useAppStore((s) => s.notes);
  const settings = useAppStore((s) => s.settings);
  const refreshData = useAppStore((s) => s.refreshData);
  const theme = getTheme(settings.active_theme);

  const [activeFolderId, setActiveFolderId] = useState<string | 'all' | 'ungrouped'>('all');
  const [search, setSearch] = useState('');
  const [folderModal, setFolderModal] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [noteModal, setNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRow | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteFolderId, setNoteFolderId] = useState<string | null>(null);

  const folderMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const f of folders) m[f.id] = f.name;
    return m;
  }, [folders]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (activeFolderId === 'ungrouped' && n.folder_id !== null) return false;
      if (activeFolderId !== 'all' && activeFolderId !== 'ungrouped' && n.folder_id !== activeFolderId) {
        return false;
      }
      if (!q) return true;
      const folderLabel = n.folder_id ? (folderMap[n.folder_id] ?? '').toLowerCase() : '';
      return (
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        folderLabel.includes(q)
      );
    });
  }, [notes, activeFolderId, search, folderMap]);

  const handleCreateFolder = async () => {
    if (!folderName.trim()) return;
    await createNoteFolder(folderName);
    await refreshData();
    setFolderName('');
    setFolderModal(false);
  };

  const handleDeleteFolder = (id: string, name: string) => {
    Alert.alert(
      'Delete folder?',
      `Delete "${name}"? Notes inside will become ungrouped.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteNoteFolder(id);
            if (activeFolderId === id) setActiveFolderId('all');
            await refreshData();
          },
        },
      ]
    );
  };

  const openNewNote = () => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteBody('');
    setNoteFolderId(
      activeFolderId !== 'all' && activeFolderId !== 'ungrouped' ? activeFolderId : null
    );
    setNoteModal(true);
  };

  const openEditNote = (note: NoteRow) => {
    setEditingNote(note);
    setNoteTitle(note.title);
    setNoteBody(note.body);
    setNoteFolderId(note.folder_id);
    setNoteModal(true);
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim()) {
      Alert.alert('Title needed', 'Please enter a note title.');
      return;
    }
    if (editingNote) {
      await updateNote(editingNote.id, {
        title: noteTitle,
        body: noteBody,
        folderId: noteFolderId,
      });
    } else {
      await createNote({ title: noteTitle, body: noteBody, folderId: noteFolderId });
    }
    await refreshData();
    setNoteModal(false);
  };

  const handleDeleteNote = (id: string) => {
    Alert.alert('Delete note?', 'This note will be permanently removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(id);
          await refreshData();
        },
      },
    ]);
  };

  return (
    <ScreenShell page="notes">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>Notes</Text>
          <View style={styles.actions}>
            <Pressable
              style={[styles.secondaryBtn, { backgroundColor: theme.chipBg }]}
              onPress={() => setFolderModal(true)}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>+ Folder</Text>
            </Pressable>
            <Pressable
              style={[styles.addBtn, { backgroundColor: theme.primary }]}
              onPress={openNewNote}
            >
              <Text style={[styles.addBtnText, { color: theme.primaryText }]}>+ Note</Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          style={[
            styles.search,
            { backgroundColor: theme.surface, borderColor: theme.surfaceBorder, color: theme.text },
          ]}
          placeholder="Search notes & folders..."
          placeholderTextColor={theme.textMuted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          <Pressable
            style={[
              styles.chip,
              { backgroundColor: activeFolderId === 'all' ? theme.primary : theme.chipBg },
            ]}
            onPress={() => setActiveFolderId('all')}
          >
            <Text
              style={[
                styles.chipText,
                { color: activeFolderId === 'all' ? theme.primaryText : theme.text },
              ]}
            >
              All ({notes.length})
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.chip,
              { backgroundColor: activeFolderId === 'ungrouped' ? theme.primary : theme.chipBg },
            ]}
            onPress={() => setActiveFolderId('ungrouped')}
          >
            <Text
              style={[
                styles.chipText,
                { color: activeFolderId === 'ungrouped' ? theme.primaryText : theme.text },
              ]}
            >
              Ungrouped
            </Text>
          </Pressable>
          {folders.map((f) => {
            const active = activeFolderId === f.id;
            return (
              <Pressable
                key={f.id}
                style={[styles.chip, { backgroundColor: active ? theme.primary : theme.chipBg }]}
                onPress={() => setActiveFolderId(f.id)}
                onLongPress={() => handleDeleteFolder(f.id, f.name)}
              >
                <Text
                  style={[styles.chipText, { color: active ? theme.primaryText : theme.text }]}
                >
                  {f.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {folders.length > 0 && (
          <Text style={[styles.hint, { color: theme.textMuted }]}>
            Tip: long-press a folder chip to delete it.
          </Text>
        )}

        <ScrollView contentContainerStyle={styles.list}>
          {filteredNotes.length === 0 ? (
            <Text style={[styles.empty, { color: theme.textMuted }]}>No notes here yet.</Text>
          ) : (
            filteredNotes.map((n) => (
              <Pressable
                key={n.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
                ]}
                onPress={() => openEditNote(n)}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.noteTitle, { color: theme.text }]}>{n.title}</Text>
                  <Pressable onPress={() => handleDeleteNote(n.id)}>
                    <Text style={[styles.delText, { color: theme.danger }]}>Delete</Text>
                  </Pressable>
                </View>
                {n.folder_id && folderMap[n.folder_id] && (
                  <Text
                    style={[
                      styles.folderBadge,
                      { backgroundColor: theme.chipBg, color: theme.text },
                    ]}
                  >
                    Folder: {folderMap[n.folder_id]}
                  </Text>
                )}
                {n.body ? (
                  <Text style={[styles.noteBody, { color: theme.textMuted }]} numberOfLines={3}>
                    {n.body}
                  </Text>
                ) : null}
              </Pressable>
            ))
          )}
        </ScrollView>
      </View>

      <Modal visible={folderModal} transparent animationType="fade" onRequestClose={() => setFolderModal(false)}>
        <View style={styles.modalBackdropCenter}>
          <View style={[styles.dialog, { backgroundColor: theme.isDark ? '#1E293B' : '#FFFFFF' }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>New Folder</Text>
            <TextInput
              style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
              placeholder="Folder name"
              placeholderTextColor={theme.textMuted}
              value={folderName}
              onChangeText={setFolderName}
            />
            <View style={styles.row}>
              <Pressable style={styles.cancelBtn} onPress={() => setFolderModal(false)}>
                <Text style={[styles.cancelBtnText, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: theme.primary }]}
                onPress={handleCreateFolder}
              >
                <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={noteModal} transparent animationType="slide" onRequestClose={() => setNoteModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.isDark ? '#1E293B' : '#FFFFFF' }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {editingNote ? 'Edit Note' : 'New Note'}
            </Text>
            <TextInput
              style={[styles.input, { borderColor: theme.surfaceBorder, color: theme.text }]}
              placeholder="Note title"
              placeholderTextColor={theme.textMuted}
              value={noteTitle}
              onChangeText={setNoteTitle}
            />
            <TextInput
              style={[
                styles.input,
                styles.multiline,
                { borderColor: theme.surfaceBorder, color: theme.text },
              ]}
              placeholder="Write your note..."
              placeholderTextColor={theme.textMuted}
              value={noteBody}
              onChangeText={setNoteBody}
              multiline
            />
            <Text style={[styles.hint, { color: theme.textMuted }]}>Assign to folder:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              <Pressable
                style={[
                  styles.chip,
                  { backgroundColor: noteFolderId === null ? theme.primary : theme.chipBg },
                ]}
                onPress={() => setNoteFolderId(null)}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: noteFolderId === null ? theme.primaryText : theme.text },
                  ]}
                >
                  Ungrouped
                </Text>
              </Pressable>
              {folders.map((f) => {
                const active = noteFolderId === f.id;
                return (
                  <Pressable
                    key={f.id}
                    style={[styles.chip, { backgroundColor: active ? theme.primary : theme.chipBg }]}
                    onPress={() => setNoteFolderId(f.id)}
                  >
                    <Text
                      style={[styles.chipText, { color: active ? theme.primaryText : theme.text }]}
                    >
                      {f.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.row}>
              <Pressable style={styles.cancelBtn} onPress={() => setNoteModal(false)}>
                <Text style={[styles.cancelBtnText, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: theme.primary }]}
                onPress={handleSaveNote}
              >
                <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 26 },
  actions: { flexDirection: 'row', gap: 8 },
  addBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  addBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  secondaryBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  secondaryBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  search: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  chipRow: { flexGrow: 0, maxHeight: 40 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginRight: 8 },
  chipText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  hint: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  list: { gap: 10, paddingBottom: 116 },
  empty: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, textAlign: 'center', marginTop: 24 },
  card: { borderRadius: 18, padding: 14, borderWidth: 1, gap: 6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, flex: 1 },
  delText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  folderBadge: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  noteBody: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalBackdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: { borderRadius: 20, padding: 20, gap: 12 },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 22 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
});
