"""Verify science lesson calculations and project-pack contents without executing learner uploads."""
import ast
import contextlib
import io
import json
import math
import os
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent

def lessons(subject):
    return json.loads((root / 'content' / ('science-' + subject + '.json')).read_text(encoding='utf-8'))

def run(lesson):
    scope = {}
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        exec(compile(lesson['example']['code'], lesson['slug'], 'exec'), scope)
    return scope, output.getvalue().strip().splitlines()

def parsed(lines):
    values=[]
    for line in lines:
        try: values.append(ast.literal_eval(line))
        except (ValueError, SyntaxError): values.append(line)
    return values

mode = os.environ.get('SCIENCE_CHECK', 'standard')
if mode == 'standard':
    expected = [
      [36,'2 2'],[-4.0,-4.0],[0.2231,[1,0]],
      [[9.0,5.76,3.6864,2.3593,1.5099],2.01696],[5.0,True,True]
    ]
    for lesson, result in zip(lessons('science-math'), expected):
        scope, lines=run(lesson)
        assert parsed(lines)==result,(lesson['slug'],lines)
    for lesson, result in zip(lessons('feature-engineering')[:2], [[[ [2,10],[5,30] ],[0,1]],[20.0,[20.0,1000]]]):
        scope, lines=run(lesson)
        assert parsed(lines)==result,(lesson['slug'],lines)
    projects=lessons('science-projects')
    for index, result in [(0,['MAE',6]),(4,['teaching demonstration only',4])]:
        scope, lines=run(projects[index]); assert parsed(lines)==result,(index,lines)
    archive_path=root.parent / 'client' / 'public' / 'resources' / 'data-science-projects.zip'
    with zipfile.ZipFile(archive_path) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist())=={'data-science-projects/'+name for name in ['README.md','MODEL_CARD.md','requirements.txt','regression.py','classification.py','clustering.py']}
        for index,name in [(1,'regression.py'),(2,'classification.py'),(3,'clustering.py')]:
            code=archive.read('data-science-projects/'+name).decode('utf-8')
            assert code==projects[index]['example']['code']+'\n',name
            ast.parse(code)
        assert 'final test' in archive.read('data-science-projects/README.md').decode('utf-8').lower()
    print('9 standard Python examples and starter ZIP verified.')
elif mode == 'libraries':
    import numpy as np
    import pandas as pd
    from sklearn.metrics import mean_absolute_error
    count=0
    for subject, indexes in [('feature-engineering',range(2,5)),('machine-learning',range(5)),('model-evaluation',range(5)),('science-projects',range(1,4))]:
        for index in indexes:
            lesson=lessons(subject)[index]
            scope,lines=run(lesson); values=parsed(lines); count+=1
            if subject=='feature-engineering':
                if index==2:
                    assert values==[['region_North','region_South'],[[1.0,0.0],[0.0,0.0]]],values
                elif index==3:
                    assert values==[[20.0],[[0.0]],[[2.449]]],values
                else:
                    assert values==[[0,1]],values
                    assert scope['model'].named_steps['columntransformer'].transformers_[0][1].named_steps['simpleimputer'].statistics_[0]==3.5
            elif subject=='machine-learning':
                if index==0: assert values==[2.0,1.0,[9.0]],values
                elif index==1:
                    assert values[0]==30 and 0.7<=values[1]<=1,values
                    assert np.allclose(scope['model'].named_steps['standardscaler'].mean_,scope['X_train'].mean(axis=0))
                elif index==2: assert 1<=values[0]<=3 and 0.7<=values[1]<=1,values
                elif index==3: assert values==[[[0.333,0.333],[9.333,9.333]],2],values
                else: assert values==[(4,1),[1.0]],values
            elif subject=='model-evaluation':
                if index==0:
                    assert values==['6 2',True],values
                    assert set(scope['groups'][scope['train_ids']]).isdisjoint(scope['groups'][scope['test_ids']])
                elif index==1: assert values==[[[1,1],[1,1]],0.5,0.5,0.5,0.5],values
                elif index==2: assert values==[1.0,1.291,0.375],values
                elif index==3:
                    assert values==[3,True,20],values
                    assert scope['search'].n_splits_==3
                    assert np.all(scope['search'].cv_results_['mean_test_score']<=0)
                    assert np.allclose(scope['search'].best_estimator_.named_steps['standardscaler'].mean_,scope['X_train'].mean(axis=0))
                else: assert values==[(4,),45],values
            elif subject=='science-projects':
                if index==1:
                    assert values[0]==40 and 0<=values[1]<values[2],values
                    assert np.allclose(scope['model'].named_steps['standardscaler'].mean_,scope['X_train'].mean(axis=0))
                elif index==2:
                    assert values[0]==30 and 0<=values[1]<=1 and 0<=values[2]<=1 and 0<=values[3]<=1,values
                    assert values[1]>values[3],values
                else: assert values[:2]==[120,3] and -1<=values[2]<=1,values
    assert count==16
    print('16 scikit-learn examples verified, including train-only preprocessing and project baselines.')
else:
    raise ValueError(mode)
