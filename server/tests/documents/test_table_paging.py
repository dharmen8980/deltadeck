"""CSV / xlsx preview pages: offsets, checkpoints, sheets, validation."""

import os

import pytest
from deltadeck.readers import delimited, table, xlsx
from deltadeck.readers.delimited import read_csv
from deltadeck.readers.xlsx import read_xlsx
from helpers.fs import write
from helpers.server import running


@pytest.fixture
def small_pages(monkeypatch):
    monkeypatch.setattr(delimited, "CSV_MAX_ROWS", 10)
    monkeypatch.setattr(delimited, "CSV_CHECKPOINT", 4)
    monkeypatch.setattr(xlsx, "XLSX_MAX_ROWS", 10)


def _rows(n, start=0):
    return "".join(f"{i},v{i}\n" for i in range(start, start + n))


def test_csv_pages(tmp_path, small_pages):
    p = tmp_path / "t.csv"
    write(p, "a,b\n" + _rows(25))
    first = read_csv(str(p), "csv")
    assert first["header"] == ["a", "b"] and first["offset"] == 0 and first["rows"][0] == ["0", "v0"]
    assert len(first["rows"]) == 10 and first["total_rows"] == 25 and first["has_more"] and first["truncated"]
    assert first["page_size"] == 10 and not first["total_estimated"]
    mid = read_csv(str(p), "csv", 10)
    assert mid["header"] == ["a", "b"] and [r[0] for r in mid["rows"]] == [str(i) for i in range(10, 20)]
    assert mid["has_more"] and mid["total_rows"] == 25
    odd = read_csv(str(p), "csv", 7)  # not on a checkpoint
    assert [r[0] for r in odd["rows"]] == [str(i) for i in range(7, 17)]
    last = read_csv(str(p), "csv", 20)
    assert [r[0] for r in last["rows"]] == [str(i) for i in range(20, 25)]
    assert not last["has_more"] and last["total_rows"] == 25 and last["page_size"] == 10
    past = read_csv(str(p), "csv", 1000)
    assert past["header"] == ["a", "b"] and past["rows"] == [] and not past["has_more"]
    assert past["total_rows"] == 25 and past["offset"] == 1000


def test_csv_checkpoints_recorded_and_used(tmp_path, small_pages):
    p = tmp_path / "t.csv"
    write(p, "a,b\n" + _rows(25))
    read_csv(str(p), "csv")
    idx = delimited._csv_index[str(p)]
    assert len(idx.points) == 7 and idx.total == 25  # rows 0, 4, ..., 24
    with open(p, "rb") as f:
        data = f.read()
    for i, off in enumerate(idx.points):
        assert data[off:].startswith(f"{i * 4},".encode())
    # a stale checkpoint table would be used if the file were not re-validated
    assert read_csv(str(p), "csv", 13)["rows"][0] == ["13", "v13"]


def test_csv_multiline_quoted_fields_across_pages(tmp_path, small_pages):
    p = tmp_path / "q.csv"
    body = "".join(f'{i},"line one\nline two {i}\r\nthree"\n' for i in range(23))
    write(p, "id,text\n" + body)
    every = [r for o in (0, 10, 20) for r in read_csv(str(p), "csv", o)["rows"]]
    assert [r[0] for r in every] == [str(i) for i in range(23)]
    assert every[13][1] == "line one\nline two 13\r\nthree"
    assert read_csv(str(p), "csv", 5)["rows"][0] == ["5", "line one\nline two 5\r\nthree"]
    assert read_csv(str(p), "csv", 9)["total_rows"] == 23


def test_csv_invalid_utf8_and_cr_lines_keep_offsets(tmp_path, small_pages):
    p = tmp_path / "b.csv"
    rows = b"".join(b"%d,\xff\xfe%d\r" % (i, i) for i in range(20))  # old Mac line ends
    write(p, b"a,b\r" + rows)
    read_csv(str(p), "csv")
    page = read_csv(str(p), "csv", 13)
    assert page["rows"][0] == ["13", "��13"] and page["total_rows"] == 20


def test_csv_checkpoints_reset_when_file_changes(tmp_path, small_pages):
    p = tmp_path / "t.csv"
    write(p, "a,b\n" + _rows(25))
    assert read_csv(str(p), "csv", 12)["rows"][0] == ["12", "v12"]
    write(p, "a,b\n" + "".join(f"{i},longer value {i}\n" for i in range(100, 118)))
    st = os.stat(p)
    os.utime(p, ns=(st.st_atime_ns, st.st_mtime_ns + 1_000_000))
    page = read_csv(str(p), "csv", 12)
    assert page["rows"][0] == ["112", "longer value 112"] and page["total_rows"] == 18
    assert delimited._csv_index[str(p)].sig == (os.stat(p).st_size, os.stat(p).st_mtime_ns)


def test_tsv_pages(tmp_path, small_pages):
    p = tmp_path / "t.tsv"
    write(p, "a\tb\n" + "".join(f"{i}\tx,y\n" for i in range(15)))
    page = read_csv(str(p), "tsv", 10)
    assert page["header"] == ["a", "b"] and page["rows"][0] == ["10", "x,y"] and len(page["rows"]) == 5


def test_csv_estimated_total_on_deep_pages(tmp_path, monkeypatch, small_pages):
    monkeypatch.setattr(delimited, "CSV_COUNT_MAX", 16 * 1024)
    p = tmp_path / "h.csv"
    write(p, "h1,h2\n" + "".join(f"{i:06d},x\n" for i in range(20_000)))
    first = read_csv(str(p), "csv")
    assert first["total_estimated"] and abs(first["total_rows"] - 20_000) < 50
    deep = read_csv(str(p), "csv", 15_000)
    assert deep["rows"][0] == ["015000", "x"] and deep["total_estimated"] and deep["has_more"]
    assert abs(deep["total_rows"] - 20_000) < 50
    end = read_csv(str(p), "csv", 19_995)
    assert len(end["rows"]) == 5 and not end["has_more"] and not end["total_estimated"]
    assert end["total_rows"] == 20_000


def test_csv_page_size_estimated_for_wide_last_page(tmp_path, monkeypatch):
    monkeypatch.setattr(table, "TABLE_MAX_CELLS", 100)
    p = tmp_path / "w.csv"
    write(p, ",".join("h" * 10) + "\n" + "".join(",".join([str(i)] * 10) + "\n" for i in range(25)))
    first = read_csv(str(p), "csv")
    assert len(first["rows"]) == 9 and first["page_size"] == 9 and first["has_more"]
    last = read_csv(str(p), "csv", 18)
    assert len(last["rows"]) == 7 and last["page_size"] == 9 and not last["has_more"]


def _book(path):
    from openpyxl import Workbook

    wb = Workbook()
    ws = wb.active
    ws.title = "One"
    ws.append(["k", "v"])
    for i in range(25):
        ws.append([f"r{i}", i])
    wb.create_sheet("Two").append(["x"])
    wb.create_sheet("Empty")
    wb.save(path)


def test_xlsx_sheets_and_pages(tmp_path, small_pages):
    p = tmp_path / "b.xlsx"
    _book(p)
    for _ in range(2):  # counted, then cached counts
        r = read_xlsx(str(p))
        assert [s["name"] for s in r["sheets"]] == ["One", "Two", "Empty"]
        assert [s["total_rows"] for s in r["sheets"]] == [25, 0, 0]
        assert r["sheet"] == 0 and r["header"] == ["k", "v"] and r["rows"][0] == ["r0", "0"]
        assert len(r["rows"]) == 10 and r["has_more"] and r["total_rows"] == 25 and r["total_cols"] == 2
        r = read_xlsx(str(p), 0, 20)
        assert r["header"] == ["k", "v"] and [x[0] for x in r["rows"]] == [f"r{i}" for i in range(20, 25)]
        assert not r["has_more"] and r["offset"] == 20
        assert read_xlsx(str(p), 0, 500)["rows"] == []
        r = read_xlsx(str(p), 1)
        assert r["header"] == ["x"] and r["rows"] == [] and r["total_rows"] == 0
        r = read_xlsx(str(p), 9)  # clamped
        assert r["sheet"] == 2 and r["header"] == [] and r["rows"] == []


def test_xlsx_page_from_counting_pass_on_other_sheet(tmp_path, small_pages):
    p = tmp_path / "b.xlsx"
    _book(p)
    r = read_xlsx(str(p), 0, 12)  # first read: page taken during the count
    assert [x[0] for x in r["rows"]] == [f"r{i}" for i in range(12, 22)] and r["header"] == ["k", "v"]


def test_paging_routes(root, small_pages):
    write(root / "t.csv", "a,b\n" + _rows(25))
    _book(root / "b.xlsx")
    with running(root) as c:
        r = c.get("/api/csv?path=t.csv&offset=10").json()
        assert r["path"] == "t.csv" and r["offset"] == 10 and r["rows"][0] == ["10", "v10"]
        assert c.get("/api/csv?path=t.csv&offset=99999").json()["rows"] == []
        for bad in ("-1", "x", "1.5", str(10**13)):
            assert c.get(f"/api/csv?path=t.csv&offset={bad}").status_code == 422
            assert c.get(f"/api/xlsx?path=b.xlsx&offset={bad}").status_code == 422
        assert c.get("/api/xlsx?path=b.xlsx&sheet=-1").status_code == 422
        r = c.get("/api/xlsx?path=b.xlsx&sheet=0&offset=20").json()
        assert r["path"] == "b.xlsx" and r["rows"][0] == ["r20", "20"] and len(r["sheets"]) == 3
