"""Day 1 Python 练习骨架。

每个练习对应一个函数，函数体只保留 TODO 和占位返回值。
直接运行 `python day1.py` 即可查看每道题的当前状态（占位时显示“未实现”）。
"""

from __future__ import annotations

import os
import sys
from collections.abc import Callable
from contextlib import redirect_stdout
from datetime import date
from io import StringIO
from typing import Any

# 占位返回值：用于让自测段落识别“还没有开始实现”的函数
_NOT_IMPLEMENTED = object()


# ---------------------------------------------------------------------------
# 练习 1：基础输出
# ---------------------------------------------------------------------------
def hello_info() -> None:
    """用 f-string 打印三行信息：Python 版本、当前工作目录、今天的日期。"""
    # TODO: 用 print + f-string 依次打印三行，例如：
    #   Python 版本: {sys.version.split()[0]}
    #   当前工作目录: {os.getcwd()}
    #   今天的日期: {date.today().isoformat()}
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


# ---------------------------------------------------------------------------
# 练习 2：筛选岗位
# ---------------------------------------------------------------------------
def filter_by_edu(jobs: list[dict[str, Any]], edu: str) -> list[dict[str, Any]]:
    """用普通 for 循环筛选出学历等于 edu 的岗位。

    参数:
        jobs: 岗位列表，每个元素包含 company/title/edu/salary 四个键。
        edu:  目标学历，例如 "本科"。

    返回:
        学历匹配的岗位列表（保持原顺序）。
    """
    # TODO: 遍历 jobs，用 if 判断 job["edu"] == edu，把匹配项收集到结果列表后返回
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


def filter_by_edu_comp(jobs: list[dict[str, Any]], edu: str) -> list[dict[str, Any]]:
    """用列表推导式实现与 filter_by_edu 相同的筛选逻辑，便于对比两种写法。"""
    # TODO: 用一行列表推导式完成同样的筛选
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


# ---------------------------------------------------------------------------
# 练习 3：切片与计数
# ---------------------------------------------------------------------------
def slices_demo(words: list[str]) -> None:
    """对字符串列表分别取前 3 个、最后 3 个、每隔 2 个取一个并打印。"""
    # TODO: 依次打印 words[:3]、words[-3:]、words[::2]，注意先处理列表长度不足 3 的情况
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


def unique_count(words: list[str]) -> int:
    """用 set 去重，返回去重后的单词数量。"""
    # TODO: 将 words 转成 set 后返回其长度
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


def count_words(words: list[str]) -> dict[str, int]:
    """用普通 dict 手写计数，返回 {单词: 出现次数}。"""
    # TODO: 自己遍历 words，用 dict 累计每个单词出现的次数后返回
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


# ---------------------------------------------------------------------------
# 练习 4：字典操作
# ---------------------------------------------------------------------------
def dict_ops(job: dict[str, Any]) -> None:
    """对一条岗位 dict 演示新增、修改、del 删除、pop 删除四种操作。

    要求每完成一步就打印一次当前 dict。
    """
    # TODO: 1) 新增字段 link
    # TODO: 2) 修改 salary
    # TODO: 3) 用 del 删除一个键（例如 edu）
    # TODO: 4) 用 pop 删除另一个键（例如 title）
    # 每一步之后 print(job)
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


def nested_get(jobs: list[dict[str, Any]]) -> int | None:
    """演示 jobs[0]["salary"]["min"] 这种嵌套取值。

    当第一条岗位没有 salary 键、或 salary 不是 dict、或缺少 min 时，
    做一次保底处理并返回 None，而不是直接抛异常。
    """
    # TODO: 使用 try/except（或 dict.get 链式判断）安全地取出嵌套值
    return _NOT_IMPLEMENTED  # type: ignore[return-value]


# ---------------------------------------------------------------------------
# 自测段落
# ---------------------------------------------------------------------------
_UNSET = object()


def _run(
    label: str,
    func: Callable[..., Any],
    *args: Any,
    expected: Any = _UNSET,
    expect_output: bool = False,
) -> None:
    """执行一个练习用例，并打印它的当前状态。"""
    buffer = StringIO()
    try:
        with redirect_stdout(buffer):
            result = func(*args)
    except Exception as exc:  # 练习阶段暴露真实异常，方便定位
        print(f"[失败] {label}: {type(exc).__name__}: {exc}")
        return

    if result is _NOT_IMPLEMENTED:
        print(f"[未实现] {label}")
        return

    if expect_output:
        passed = bool(buffer.getvalue().strip())
    else:
        passed = result == expected
    print(f"[{'通过' if passed else '未通过'}] {label}")


SAMPLE_JOBS: list[dict[str, Any]] = [
    {
        "company": "A 公司",
        "title": "后端开发",
        "edu": "本科",
        "salary": {"min": 15000, "max": 25000},
    },
    {
        "company": "B 公司",
        "title": "算法工程师",
        "edu": "硕士",
        "salary": {"min": 25000, "max": 40000},
    },
    {
        "company": "C 公司",
        "title": "前端开发",
        "edu": "本科",
        "salary": {"min": 12000, "max": 20000},
    },
]


if __name__ == "__main__":
    print("=== Day 1 自测 ===")

    # 练习 1
    _run("1. hello_info", hello_info, expect_output=True)

    # 练习 2
    expected_jobs = [SAMPLE_JOBS[0], SAMPLE_JOBS[2]]
    _run("2a. filter_by_edu", filter_by_edu, SAMPLE_JOBS, "本科", expected=expected_jobs)
    _run(
        "2b. filter_by_edu_comp",
        filter_by_edu_comp,
        SAMPLE_JOBS,
        "本科",
        expected=expected_jobs,
    )

    # 练习 3
    sample_words = ["python", "dict", "python", "set", "python"]
    _run("3a. slices_demo", slices_demo, sample_words, expect_output=True)
    _run("3b. unique_count", unique_count, sample_words, expected=3)
    _run(
        "3c. count_words",
        count_words,
        sample_words,
        expected={"python": 3, "dict": 1, "set": 1},
    )

    # 练习 4
    _run("4a. dict_ops", dict_ops, dict(SAMPLE_JOBS[0]), expect_output=True)
    _run("4b. nested_get", nested_get, SAMPLE_JOBS, expected=15000)
