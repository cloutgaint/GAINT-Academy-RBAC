import importlib.util
from contextlib import closing
from pathlib import Path
import sqlite3
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("backup", Path(__file__).resolve().parents[1] / "phase00-database-backup.py")
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)


class DatabaseBackupTests(unittest.TestCase):
    def test_same_count_different_values_are_detected(self):
        with sqlite3.connect(":memory:") as db:
            db.execute("CREATE TABLE evidence (value TEXT)")
            db.execute("INSERT INTO evidence VALUES ('original')")
            before = backup.sqlite_snapshot(db)
            db.execute("UPDATE evidence SET value='corrupted'")
            after = backup.sqlite_snapshot(db)
            self.assertEqual(before["row_counts"], after["row_counts"])
            self.assertNotEqual(before["content_sha256"], after["content_sha256"])

    def test_duplicate_rows_and_physical_order(self):
        with sqlite3.connect(":memory:") as db:
            db.execute("CREATE TABLE evidence (value TEXT)")
            db.executemany("INSERT INTO evidence VALUES (?)", [("a",), ("b",), ("a",)])
            before = backup.sqlite_snapshot(db)
            db.execute("DELETE FROM evidence")
            db.executemany("INSERT INTO evidence VALUES (?)", [("b",), ("a",), ("a",)])
            self.assertEqual(before, backup.sqlite_snapshot(db))
            db.execute("DELETE FROM evidence WHERE rowid=(SELECT MIN(rowid) FROM evidence WHERE value='a')")
            db.execute("INSERT INTO evidence VALUES ('b')")
            self.assertNotEqual(before, backup.sqlite_snapshot(db))

    def test_restore_preserves_blob_null_and_quoted_table(self):
        with tempfile.TemporaryDirectory(prefix="gaint-backup-test-") as directory:
            root = Path(directory)
            source = root / "source.db"
            with closing(sqlite3.connect(source)) as db:
                db.execute('CREATE TABLE "quoted""table" (payload BLOB, optional TEXT)')
                db.execute('INSERT INTO "quoted""table" VALUES (?, ?)', (b"\x00\xff", None))
                db.commit()
            output = root / "backup"
            output.mkdir()
            result = backup.backup_sqlite("sqlite:///" + source.as_posix(), output, root)
            self.assertEqual(result["restore_test"], "passed")
            self.assertEqual(result["row_counts"], {'quoted"table': 1})
            self.assertEqual(len(result["content_sha256"]['quoted"table']), 64)


if __name__ == "__main__":
    unittest.main()
