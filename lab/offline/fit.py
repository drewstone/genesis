"""Fit offline, export only bounded numerical splits for the Node reader."""
import collections
import json
import math
import sys

import lightgbm as lgb
import numpy as np


def columns(rows):
    # Never include a run id, commit, date, result, source host or literal command.
    yield from (('numeric',i) for i in range(10))
    yield from (('flags',f) for f in sorted({f for r in rows for f in r['flags']}))
    for field,minimum in [('mode',1),('project',12),('shape',24)]:
        counts=collections.Counter(r[field] for r in rows)
        yield from ((field,key) for key,n in sorted(counts.items()) if n>=minimum)


def matrix(rows, fields):
    def value(row, field, arg):
        if field=='numeric':
            return row[field][arg]
        if field=='flags':
            return int(arg in row[field])
        return int(row[field]==arg)
    return np.asarray([[value(row,*field)for field in fields]for row in rows],dtype=np.float64)


def compact(node):
    if 'leaf_value' in node:
        return node['leaf_value']
    if node['decision_type']!='<=':
        raise ValueError('Unexpected split in numerical tree')
    return [node['split_feature'],node['threshold'],compact(node['left_child']),compact(node['right_child'])]


def fit(rows,parameters):
    if len(rows)<200 or len({r['bad'] for r in rows})<2:
        raise ValueError('Need at least 200 independent records with both outcomes')
    fields=list(columns(rows))
    X=matrix(rows,fields)
    models={}
    for task,obj,target in [('typical','regression_l1','seconds'),('risk','binary','bad'),('mean','regression','seconds')]:
        leaves,iterations=parameters[task]
        y=np.array([r[target] for r in rows])
        config=dict(objective=obj,learning_rate=.09,num_leaves=leaves,min_data_in_leaf=24,
                    max_depth=5,verbosity=-1,deterministic=True,force_col_wise=True,
                    lambda_l2=2.0,num_threads=1,seed=712)
        bst=lgb.train(config,lgb.Dataset(X,label=y),num_boost_round=iterations)
        trees=[compact(t['tree_structure'])for t in bst.dump_model()['tree_info']]
        predictions=bst.predict(X[:40],num_threads=1)
        models[task]=dict(trees=trees,check=predictions.tolist())
    return dict(fields=fields,models=models,version=lgb.__version__)


if __name__=='__main__':
    request=json.load(sys.stdin)
    json.dump(fit(request['rows'],request['parameters']),sys.stdout,allow_nan=False,separators=(',',':'))
