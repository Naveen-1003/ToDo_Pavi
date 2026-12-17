import { useMemo, useState } from 'react';
import {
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
import { AnimatedModal, ConfirmDialog } from '../../components/AnimatedModal';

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
  const [folderError, setFolderError] = useState<string | null>(null);
  const [noteModal, setNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRow | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteFolderId, setNoteFolderId] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [pendingDeleteFolder, setPendingDeleteFolder] = useState<{ id: string; name: string } | null>(null);
  const [pendingDeleteNote, setPendingDeleteNote] = useState<{ id: string; title: string } | null>(null);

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
    if (!folderName.trim()) {
      setFolderError('Please enter a folder name.');
      return;
    }
    await createNoteFolder(folderName);
    await refreshData();
    setFolderName('');
    setFolderError(null);
    setFolderModal(false);
  };

  const confirmDeleteFolder = async () => {
    if (!pendingDeleteFolder) return;
    const { id } = pendingDeleteFolder;
    setPendingDeleteFolder(null);
    await deleteNoteFolder(id);
    if (activeFolderId === id) setActiveFolderId('all');
    await refreshData();
  };

  const openNewNote = () => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteBody('');
    setNoteError(null);
    setNoteFolderId(
      activeFolderId !== 'all' && activeFolderId !== 'ungrouped' ? activeFolderId : null
    );
    setNoteModal(true);
  };

  const openEditNote = (note: NoteRow) => {
    setEditingNote(note);
    setNoteTitle(note.title);
    setNoteBody(note.body);
    setNoteError(null);
    setNoteFolderId(note.folder_id);
    setNoteModal(true);
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim()) {
      setNoteError('Please enter a note title.');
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
    setNoteError(null);
    setNoteModal(false);
  };

  const confirmDeleteNote = async () => {
    if (!pendingDeleteNote) return;
    const { id } = pendingDeleteNote;
    setPendingDeleteNote(null);
    await deleteNote(id);
    await refreshData();
  };

  return (
    <ScreenShell page="notes">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>Notes</Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryBtn,
                { backgroundColor: theme.chipBg },
                pressed && styles.pressed,
              ]}
              onPress={() => {
                setFolderError(null);
                setFolderModal(true);
              }}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>+ Folder</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.addBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}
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
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: activeFolderId === 'all' ? theme.primary : theme.chipBg },
              pressed && styles.pressed,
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
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: activeFolderId === 'ungrouped' ? theme.primary : theme.chipBg },
              pressed && styles.pressed,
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
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.chip,
                  { backgroundColor: active ? theme.primary : theme.chipBg },
                  pressed && styles.pressed,
                ]}
                onPress={() => setActiveFolderId(f.id)}
                onLongPress={() => setPendingDeleteFolder({ id: f.id, name: f.name })}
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
            <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>No notes here</Text>
              <Text style={[styles.empty, { color: theme.textMuted }]}>
                Tap + Note to capture a quick thought or organize with folders.
              </Text>
            </View>
          ) : (
            filteredNotes.map((n) => (
              <Pressable
                key={n.id}
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.surfaceBorder },
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => openEditNote(n)}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.noteTitle, { color: theme.text }]}>{n.title}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${n.title}`}
                    onPress={(e) => {
                      e.stopPropagation();
                      setPendingDeleteNote({ id: n.id, title: n.title });
                    }}
                    style={({ pressed }) => [styles.delBtn, pressed && styles.pressed]}
                  >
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

      <AnimatedModal visible={folderModal} onClose={() => setFolderModal(false)} variant="center">
        <Text style={[styles.modalTitle, { color: theme.text }]}>New Folder</Text>
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Folder name</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.chipBg,
                borderColor: folderError ? theme.danger : theme.surfaceBorder,
                color: theme.text,
              },
            ]}
            placeholder="e.g. Ideas, Groceries, Journal"
            placeholderTextColor={theme.textMuted}
            value={folderName}
            onChangeText={(val) => {
              setFolderName(val);
              if (folderError) setFolderError(null);
            }}
          />
          {folderError && (
            <Text style={[styles.errorText, { color: theme.danger }]}>{folderError}</Text>
          )}
        </View>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.cancelBtn,
              { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, borderWidth: 1 },
              pressed && styles.pressed,
            ]}
            onPress={() => setFolderModal(false)}
          >
            <Text style={[styles.cancelBtnText, { color: theme.text }]}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}
            onPress={handleCreateFolder}
          >
            <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>Create</Text>
          </Pressable>
        </View>
      </AnimatedModal>

      <AnimatedModal visible={noteModal} onClose={() => setNoteModal(false)} variant="sheet">
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {editingNote ? 'Edit Note' : 'New Note'}
        </Text>
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Title</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.chipBg,
                borderColor: noteError ? theme.danger : theme.surfaceBorder,
                color: theme.text,
              },
            ]}
            placeholder="Note title"
            placeholderTextColor={theme.textMuted}
            value={noteTitle}
            onChangeText={(val) => {
              setNoteTitle(val);
              if (noteError) setNoteError(null);
            }}
          />
          {noteError && (
            <Text style={[styles.errorText, { color: theme.danger }]}>{noteError}</Text>
          )}
        </View>
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Content</Text>
          <TextInput
            style={[
              styles.input,
              styles.multiline,
              { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, color: theme.text },
            ]}
            placeholder="Write your note..."
            placeholderTextColor={theme.textMuted}
            value={noteBody}
            onChangeText={setNoteBody}
            multiline
          />
        </View>
        <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Assign to folder</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: noteFolderId === null ? theme.primary : theme.chipBg },
              pressed && styles.pressed,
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
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.chip,
                  { backgroundColor: active ? theme.primary : theme.chipBg },
                  pressed && styles.pressed,
                ]}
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
        <View style={[styles.row, styles.actionRow]}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.cancelBtn,
              { backgroundColor: theme.chipBg, borderColor: theme.surfaceBorder, borderWidth: 1 },
              pressed && styles.pressed,
            ]}
            onPress={() => setNoteModal(false)}
          >
            <Text style={[styles.cancelBtnText, { color: theme.text }]}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}
            onPress={handleSaveNote}
          >
            <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>Save</Text>
          </Pressable>
        </View>
      </AnimatedModal>

      <ConfirmDialog
        visible={pendingDeleteFolder !== null}
        title="Delete folder?"
        message={
          pendingDeleteFolder
            ? `Delete "${pendingDeleteFolder.name}"? Notes inside will remain safe and become ungrouped.`
            : ''
        }
        confirmLabel="Delete Folder"
        destructive
        onCancel={() => setPendingDeleteFolder(null)}
        onConfirm={confirmDeleteFolder}
      />

      <ConfirmDialog
        visible={pendingDeleteNote !== null}
        title="Delete note?"
        message={
          pendingDeleteNote
            ? `Permanently remove "${pendingDeleteNote.title}"?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDeleteNote(null)}
        onConfirm={confirmDeleteNote}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 26 },
  actions: { flexDirection: 'row', gap: 8 },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  search: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  chipRow: { flexGrow: 0, maxHeight: 44 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  hint: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  list: { gap: 10, paddingBottom: 116 },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Fredoka_500Medium', fontSize: 17 },
  empty: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  card: { borderRadius: 18, padding: 14, borderWidth: 1, gap: 6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, flex: 1 },
  delBtn: { minHeight: 36, minWidth: 52, alignItems: 'flex-end', justifyContent: 'center' },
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
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 23 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  errorText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  actionRow: { marginTop: 4 },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.97 }] },
});
