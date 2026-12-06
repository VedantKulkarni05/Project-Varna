"""
split.py — Patient & Lesion Grouped Stratified Splitter
======================================================
Keeps the available metadata identity groups in one split. Missing patient
identities and unrecognized cross-source duplicates remain limitations.

Simultaneously maintains equitable class balance across all splits.
"""

from __future__ import annotations

from typing import Tuple, List, Optional
import numpy as np
import pandas as pd


def prepare_group_identifiers(
    df: pd.DataFrame,
    dataset_col: str = "dataset",
    lesion_id_col: str = "lesion_id",
    patient_id_col: str = "patient_id",
    image_id_col: str = "image_id",
) -> pd.DataFrame:
    """Connect available patient, lesion and image IDs within each source.

    A shared lesion links rows even when patient metadata is present on only
    some of them. Raw metadata is preserved; these are split constraints, not
    recovered patient identities or cross-source duplicate detection.
    """
    df = df.copy()
    parents = {}
    record_nodes = []
    priority = {"patient_id": 0, "lesion_id": 1, "image_id": 2, "row_index": 3}

    def find(node):
        parents.setdefault(node, node)
        root = node
        while parents[root] != root:
            root = parents[root]
        while parents[node] != node:
            previous = parents[node]
            parents[node] = root
            node = previous
        return root

    def join(left, right):
        a, b = find(left), find(right)
        if a != b:
            parents[b] = a

    for position, (_, row) in enumerate(df.iterrows()):
        source = str(row.get(dataset_col, "")).strip().lower()
        nodes = []
        for kind, column in (("patient_id", patient_id_col),
                             ("lesion_id", lesion_id_col),
                             ("image_id", image_id_col)):
            value = row.get(column)
            if pd.notna(value) and bool(str(value).strip()):
                nodes.append((source, kind, str(value).strip()))
        if not nodes:
            # Exposed to the notebook guard, never used to invent an identity.
            nodes = [(source, "row_index", str(position))]
        find(nodes[0])
        for node in nodes[1:]:
            join(nodes[0], node)
        record_nodes.append(nodes[0])

    # Select a stable, readable representative of each connected metadata group.
    anchors = {}
    for node in parents:
        root = find(node)
        key = (priority[node[1]], node[2])
        if root not in anchors or key < (priority[anchors[root][1]], anchors[root][2]):
            anchors[root] = node
    representatives = [anchors[find(node)] for node in record_nodes]
    df["group_id"] = [f"{source}:{kind}:{value}" for source, kind, value in representatives]
    df["group_source"] = [kind for _, kind, _ in representatives]
    return df


def stratified_group_split(
    df: pd.DataFrame,
    group_col: str = "group_id",
    target_col: str = "class_idx",
    test_size: float = 0.15,
    val_size: float = 0.15,
    random_state: int = 42,
    verbose: bool = True,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """
    Splits available identity groups without sharing group IDs across partitions.
    Image-level groups do not establish patient independence.

    Args:
        df: Input DataFrame.
        group_col: Column with patient/lesion identifiers.
        target_col: Target class index column (0 to num_classes-1).
        test_size: Fraction of groups assigned to test.
        val_size: Fraction of groups assigned to validation.
        random_state: Seed for reproducibility.
        verbose: If True, prints split statistics and verifies zero overlap.

    Returns:
        (train_df, val_df, test_df)
    """
    rng = np.random.default_rng(random_state)

    # Aggregate classes present in each group
    group_data = []
    classes = sorted(df[target_col].unique())
    num_classes = len(classes)

    for gid, group_df in df.groupby(group_col):
        counts = group_df[target_col].value_counts().to_dict()
        # Most frequent class in group (for stratification)
        primary_cls = group_df[target_col].mode()[0]
        group_data.append({
            "group_id": gid,
            "size": len(group_df),
            "primary_class": primary_cls,
            "counts": counts,
        })

    gdf = pd.DataFrame(group_data)
    total_samples = len(df)
    target_test_samples = int(total_samples * test_size)
    target_val_samples = int(total_samples * val_size)

    # Distribute per primary class to preserve stratification
    train_groups = set()
    val_groups = set()
    test_groups = set()

    for c in classes:
        c_groups = gdf[gdf["primary_class"] == c].copy()
        shuffled_gids = rng.permutation(c_groups["group_id"].values)
        
        n_c = len(shuffled_gids)
        n_test = int(round(n_c * test_size))
        n_val = int(round(n_c * val_size))
        
        test_g = shuffled_gids[:n_test]
        val_g = shuffled_gids[n_test : n_test + n_val]
        train_g = shuffled_gids[n_test + n_val :]
        
        test_groups.update(test_g)
        val_groups.update(val_g)
        train_groups.update(train_g)

    # Compile dataframes
    train_df = df[df[group_col].isin(train_groups)].copy().reset_index(drop=True)
    val_df   = df[df[group_col].isin(val_groups)].copy().reset_index(drop=True)
    test_df  = df[df[group_col].isin(test_groups)].copy().reset_index(drop=True)

    # Verify zero leakage
    leak_train_test = set(train_df[group_col]) & set(test_df[group_col])
    leak_train_val  = set(train_df[group_col]) & set(val_df[group_col])
    leak_val_test   = set(val_df[group_col]) & set(test_df[group_col])

    assert len(leak_train_test) == 0, f"Critical: {len(leak_train_test)} groups leaked between Train & Test!"
    assert len(leak_train_val) == 0, f"Critical: {len(leak_train_val)} groups leaked between Train & Val!"
    assert len(leak_val_test) == 0, f"Critical: {len(leak_val_test)} groups leaked between Val & Test!"

    if verbose:
        print(f"[GroupSplitter] Split complete with disjoint metadata identity groups:")
        print(f"  Train: {len(train_df):6,} images ({len(train_groups):5,} identity groups)")
        print(f"  Val:   {len(val_df):6,} images ({len(val_groups):5,} identity groups)")
        print(f"  Test:  {len(test_df):6,} images ({len(test_groups):5,} identity groups)")
        print(f"  Total: {len(df):6,} images verified across {len(gdf):5,} distinct groups.")

    return train_df, val_df, test_df
