"""
queues.py - Queues and Circular Queues (DSA research project No. 11)
Author: Elkhan Hamidov

Three FIFO (first in, first out) queues with the same interface:
    enqueue(item)  add an item at the back
    dequeue()      remove and return the item at the front
    peek()         look at the front item without removing it
    is_empty()     True if there are no items
    size()         number of items

1. ListQueue     - naive: a Python list, dequeue uses list.pop(0)      -> O(n)
2. DequeQueue    - collections.deque, dequeue uses popleft()           -> O(1)
3. CircularQueue - fixed-size array + head/tail + modulo wrap-around   -> O(1)
"""

from collections import deque
import json
import time


class ListQueue:
    """Naive queue built on a Python list."""

    def __init__(self):
        self._items = []

    def enqueue(self, item):
        # append() adds at the end of the list: amortised O(1)
        self._items.append(item)

    def dequeue(self):
        if not self._items:
            raise IndexError("queue is empty")
        # pop(0) removes the FIRST item, then Python must shift ALL the
        # remaining items one place to the left. That is O(n).
        return self._items.pop(0)

    def peek(self):
        if not self._items:
            raise IndexError("queue is empty")
        return self._items[0]

    def is_empty(self):
        return len(self._items) == 0

    def size(self):
        return len(self._items)


class DequeQueue:
    """Queue built on collections.deque (double-ended queue)."""

    def __init__(self):
        self._items = deque()

    def enqueue(self, item):
        self._items.append(item)       # O(1) at the right end

    def dequeue(self):
        if not self._items:
            raise IndexError("queue is empty")
        # popleft() works on the left end without shifting anything: O(1)
        return self._items.popleft()

    def peek(self):
        if not self._items:
            raise IndexError("queue is empty")
        return self._items[0]

    def is_empty(self):
        return len(self._items) == 0

    def size(self):
        return len(self._items)


class CircularQueue:
    """Fixed-capacity queue stored in an array that wraps around.

    head = index of the FRONT item (the next one to dequeue)
    tail = index of the next FREE slot (where the next enqueue goes)
    size = how many items are stored right now

    We keep a size counter. When head == tail the queue could be empty OR
    full, and the counter tells us which: size == 0 -> empty,
    size == capacity -> full. This uses every slot of the array.
    """

    def __init__(self, capacity):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self._data = [None] * capacity   # the fixed-size array
        self._capacity = capacity
        self._head = 0
        self._tail = 0
        self._size = 0

    def enqueue(self, item):
        if self._size == self._capacity:
            raise OverflowError(f"queue is full (capacity {self._capacity})")
        self._data[self._tail] = item                    # write at the tail
        self._tail = (self._tail + 1) % self._capacity   # move tail, wrap to 0
        self._size += 1

    def dequeue(self):
        if self._size == 0:
            raise IndexError("queue is empty")
        item = self._data[self._head]                    # read at the head
        self._data[self._head] = None                    # free the slot
        self._head = (self._head + 1) % self._capacity   # move head, wrap to 0
        self._size -= 1
        return item

    def peek(self):
        if self._size == 0:
            raise IndexError("queue is empty")
        return self._data[self._head]

    def is_empty(self):
        return self._size == 0

    def is_full(self):
        return self._size == self._capacity

    def size(self):
        return self._size

    def __str__(self):
        return (f"data={self._data} head={self._head} "
                f"tail={self._tail} size={self._size}")


def demo():
    """Small demonstration with sample input and output."""
    # 1) Same behaviour, different speed: both give the oldest item first.
    list_q, deque_q = ListQueue(), DequeQueue()
    for ticket in (1, 2, 3):
        list_q.enqueue(ticket)
        deque_q.enqueue(ticket)
    print("ListQueue dequeue:", list_q.dequeue(),
          "| DequeQueue dequeue:", deque_q.dequeue())

    # 2) Circular queue with capacity 5: fill it up.
    q = CircularQueue(5)
    for name in ["A", "B", "C", "D", "E"]:
        q.enqueue(name)
    print("Full queue:", q)

    # 3) Overflow: no free slot left.
    try:
        q.enqueue("F")
    except OverflowError as err:
        print("Overflow:", err)

    # 4) Free two slots at the front, then add two more: tail wraps to 0.
    print("Dequeue:", q.dequeue())
    print("Dequeue:", q.dequeue())
    q.enqueue("F")
    q.enqueue("G")
    print("After F, G:", q)
    print("Front:", q.peek())

    # 5) Empty the queue: items leave in arrival order (FIFO).
    order = []
    while not q.is_empty():
        order.append(q.dequeue())
    print("Drained in order:", order)

    # 6) Underflow: nothing left to remove.
    try:
        q.dequeue()
    except IndexError as err:
        print("Underflow:", err)


def speed_test(n=20000):
    """Time n dequeues on ListQueue and DequeQueue. Returns a JSON string
    with the times in seconds (used by the speed-test bars on the page)."""
    list_q, deque_q = ListQueue(), DequeQueue()
    for i in range(n):
        list_q.enqueue(i)
        deque_q.enqueue(i)

    start = time.perf_counter()
    for _ in range(n):
        list_q.dequeue()
    list_time = time.perf_counter() - start

    start = time.perf_counter()
    for _ in range(n):
        deque_q.dequeue()
    deque_time = time.perf_counter() - start

    return json.dumps({"n": n, "list": list_time, "deque": deque_time})


if __name__ == "__main__":
    demo()
