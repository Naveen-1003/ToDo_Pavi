import { useMemo, useState } from 'react';
import { useIsFocused } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Text,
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
import { withAlpha } from '../../theme/colors';
import { getTheme } from '../../theme/themes';
import { AnimatedModal, ConfirmDialog } from '../../components/AnimatedModal';
import { AnimatedChip, PressableScale, Reveal } from '../../components/motion';
import { DoraActions, DoraInput, EmptyState } from '../../components/doraemon';

export default function NotesScreen() {
  const focused = useIsFocused();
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
            <PressableScale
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
            </PressableScale>
            <PressableScale
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.addBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}
              onPress={openNewNote}
            >
              <Text style={[styles.addBtnText, { color: theme.primaryText }]}>+ Note</Text>
            </PressableScale>
          </View>
        </View>

        <DoraInput placeholder="Search notes & folders..." value={search} onChangeText={setSearch} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {[
            { id: 'all', label: `All (${notes.length})` },
            { id: 'ungrouped', label: 'Ungrouped' },
            ...folders.map((f) => ({ id: f.id, label: f.name })),
          ].map((c) => (
            <AnimatedChip
              key={c.id}
              label={c.label}
              active={activeFolderId === c.id}
              onPress={() => setActiveFolderId(c.id)}
              onLongPress={
                c.id === 'all' || c.id === 'ungrouped'
                  ? undefined
                  : () => setPendingDeleteFolder({ id: c.id, name: c.label })
              }
              activeBg={theme.primary}
              inactiveBg={theme.chipBg}
              activeText={theme.primaryText}
              inactiveText={theme.text}
              style={styles.chip}
            />
          ))}
        </ScrollView>

        {folders.length > 0 && (
          <Text style={[styles.hint, { color: theme.textMuted }]}>
            Tip: long-press a folder chip to delete it.
          </Text>
        )}

        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {filteredNotes.length === 0 ? (
            <Reveal style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
              <EmptyState
                title="No notes here"
                message="Tap + Note to capture a quick thought or organize with folders."
                paused={!focused}
              />
            </Reveal>
          ) : (
            filteredNotes.map((n, i) => (
              <Reveal key={n.id} index={i} list>
              <PressableScale
                scaleTo={0.985}
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.surfaceBorder, borderBottomColor: withAlpha(theme.primary, 0.3) },
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => openEditNote(n)}
              >
                <View style={styles.cardTop}>
                  <Text style={[styles.noteTitle, { color: theme.text }]}>{n.title}</Text>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${n.title}`}
                    onPress={(e) => {
                      e.stopPropagation();
                      setPendingDeleteNote({ id: n.id, title: n.title });
                    }}
                    style={[styles.delBtn, { borderColor: withAlpha(theme.danger, 0.45) }]}
                  >
                    <Text style={[styles.delText, { color: theme.danger }]}>Delete</Text>
                  </PressableScale>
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
              </PressableScale>
              </Reveal>
            ))
          )}
        </ScrollView>
      </View>

      <AnimatedModal visible={folderModal} onClose={() => setFolderModal(false)} variant="center">
        <Text style={[styles.modalTitle, { color: theme.text }]}>New Folder</Text>
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Folder name</Text>
          <DoraInput
            error={Boolean(folderError)}
            placeholder="e.g. Ideas, Groceries, Journal"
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
        <DoraActions
          confirmLabel="Create"
          onCancel={() => setFolderModal(false)}
          onConfirm={handleCreateFolder}
        />
      </AnimatedModal>

      <AnimatedModal visible={noteModal} onClose={() => setNoteModal(false)} variant="sheet">
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {editingNote ? 'Edit Note' : 'New Note'}
        </Text>
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Title</Text>
          <DoraInput
            error={Boolean(noteError)}
            placeholder="Note title"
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
          <DoraInput
            style={styles.multiline}
            placeholder="Write your note..."
            value={noteBody}
            onChangeText={setNoteBody}
            multiline
          />
        </View>
        <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Assign to folder</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {[{ id: null as string | null, name: 'Ungrouped' }, ...folders].map((f) => (
            <AnimatedChip
              key={f.id ?? 'none'}
              label={f.name}
              active={noteFolderId === f.id}
              onPress={() => setNoteFolderId(f.id)}
              activeBg={theme.primary}
              inactiveBg={theme.chipBg}
              activeText={theme.primaryText}
              inactiveText={theme.text}
              style={styles.chip}
            />
          ))}
        </ScrollView>
        <DoraActions onCancel={() => setNoteModal(false)} onConfirm={handleSaveNote} />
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
  title: { fontFamily: 'Fredoka_600SemiBold', fontSize: 28 },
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
    borderRadius: 24,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Fredoka_500Medium', fontSize: 17 },
  empty: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  card: { borderRadius: 18, padding: 14, borderWidth: 1.5,
    borderBottomWidth: 4, gap: 6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, flex: 1 },
  delBtn: { minHeight: 32, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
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
  modalTitle: { fontFamily: 'Fredoka_600SemiBold', fontSize: 24, textAlign: 'center' },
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
