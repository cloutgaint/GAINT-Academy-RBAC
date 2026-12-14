from app.academic import report_summary

def test_report_summary():
    assert report_summary([{"marks":90},{"marks":70}])=={"total":160,"maximum":200,"percentage":80.0,"grade":"A"}

def test_empty_report():
    assert report_summary([])["grade"] is None

def test_zero_marks():
    assert report_summary([{"marks":0}])["grade"]=="E"
