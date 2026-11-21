"""Execute analyst examples; SQLite verifies portable SQL, not native MySQL behavior."""
import ast
import contextlib
import csv
import io
import json
import os
import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parent

def lessons(subject):
    return json.loads((root / 'content' / ('analyst-' + subject + '.json')).read_text(encoding='utf-8'))

expected = {
 'statistics': [[2,160],[40,20,20.0],[7,2.0],['3/10',0.3,0.25],[5.0]],
 'numpy-pandas': [
   [[100,30,20],150,[100,30]],
   [(3,2),['North','South'],100],
   [1,['North','South','North']],
   [[{'region':'North','revenue':120,'orders':2},{'region':'South','revenue':30,'orders':1}]],
   [3,150,['both','both','both']]],
 'analysis-projects': {1:[(4,4),200,True],2:[{'North':120,'South':80},{'2025-01':150,'2025-02':50},50.0],3:[{'A':2,'B':1,'C':1},(3,1),33.33]}
}

def parse(line):
    if line == '4 4': return (4,4)
    if line == '3 1': return (3,1)
    try: return ast.literal_eval(line)
    except (ValueError, SyntaxError): return line

mode = os.environ.get('ANALYST_CHECK', 'standard')
if mode == 'standard':
    for subject in ('statistics', 'analysis-projects'):
        for index, lesson in enumerate(lessons(subject)):
            if subject == 'analysis-projects' and index not in expected[subject]: continue
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                exec(compile(lesson['example']['code'], lesson['slug'], 'exec'), {})
            assert [parse(line) for line in output.getvalue().splitlines()] == expected[subject][index], (subject,index,output.getvalue())
    sample = root.parent / 'client' / 'public' / 'resources' / 'data-analyst-orders.csv'
    with sample.open(encoding='utf-8', newline='') as stream: rows=list(csv.DictReader(stream))
    assert len(rows)==4 and len({r['OrderId'] for r in rows})==4
    assert sum(int(r['Amount']) for r in rows)==200
    assert sum(int(r['Amount']) for r in rows if r['Region']=='North')==120
    assert len({r['CustomerId'] for r in rows})==3
    expected_sql = [
      [('Large',150),('Small',50)], [(1,100)], [('North',120)],
      [(1,'North',100,1,100,None),(2,'South',30,1,30,None),(3,'North',20,2,120,100),(4,'South',50,2,80,30)],
      [('North',120),('South',30)]
    ]
    for index,lesson in enumerate(lessons('sql-analytics')):
        with sqlite3.connect(':memory:') as connection:
            cursor=None
            for statement in lesson['example']['code'].split(';'):
                if statement.strip(): cursor=connection.execute(statement)
            assert cursor.fetchall()==expected_sql[index], lesson['slug']
    print('8 standard Python examples, practice CSV, and 5 portable SQL result sets verified (SQLite, not MySQL).')
elif mode == 'libraries':
    os.environ['MPLBACKEND']='Agg'
    import matplotlib.pyplot as plt
    import numpy
    import pandas
    import seaborn
    plt.show=lambda: None
    for index,lesson in enumerate(lessons('numpy-pandas')):
        output=io.StringIO()
        with contextlib.redirect_stdout(output): exec(compile(lesson['example']['code'],lesson['slug'],'exec'),{})
        assert [parse(line) for line in output.getvalue().splitlines()]==expected['numpy-pandas'][index], (lesson['slug'],output.getvalue())
    for index,lesson in enumerate(lessons('data-visualization')):
        plt.close('all')
        exec(compile(lesson['example']['code'],lesson['slug'],'exec'),{})
        fig=plt.gcf()
        assert len(fig.axes)==(2 if index==3 else 1)
        assert all(ax.get_title() for ax in fig.axes),lesson['slug']
        fig.canvas.draw()
        if index in (0,4):
            patches=fig.axes[0].patches
            values=[p.get_height() if index==0 else p.get_width() for p in patches]
            assert values==[120,30],values
        plt.close(fig)
    print('5 NumPy/pandas examples and 5 noninteractive chart examples verified.')
else:
    raise ValueError(mode)
