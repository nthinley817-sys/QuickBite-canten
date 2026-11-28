package com.quickbite.dsa;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

/**
 * Priority queue backed by a binary min-heap stored in an array.
 *
 * WHAT IT IS
 *   A priority queue always hands you the MOST URGENT item next, not the
 *   oldest. QuickBite gives High priority orders first, and among orders with
 *   the same priority, whoever ordered first (so it stays fair).
 *   "Most urgent" is decided by the comparator: the item that compares
 *   smallest comes out first.
 *
 * WHAT A BINARY HEAP IS
 *   A binary tree where every parent is more urgent than (or equal to) its
 *   children. That one rule means the most urgent item is always at the top.
 *   The tree is kept "complete" (filled level by level, left to right), so it
 *   fits in a plain array with no pointers:
 *
 *              [0]                 index 0 is the root (most urgent)
 *            /     \
 *         [1]       [2]            for the node at index i:
 *        /   \     /                 left child  = 2i + 1
 *      [3]  [4]  [5]                 right child = 2i + 2
 *                                    parent      = (i - 1) / 2
 *
 * HOW IT STAYS CORRECT
 *   add  : put the new item at the end, then "sift up" (swap with its parent
 *          while it is more urgent than the parent).
 *   poll : take the root, move the last item to the root, then "sift down"
 *          (swap with the more urgent child until both children are less urgent).
 *   Each sift moves at most one level per step, and the tree is only log n
 *   levels tall, so both are O(log n).
 *
 * COST SUMMARY
 *   add O(log n) | poll O(log n) | peek O(1) | toSortedList O(n log n)
 */
public class PriorityOrderQueue<T> {

    private static final int INITIAL_CAPACITY = 16;

    private final Comparator<? super T> comparator;     // decides which item is "more urgent" (smaller = first)
    private Object[] heap = new Object[INITIAL_CAPACITY]; // the tree, stored level by level
    private int size;                                   // how many slots of the array are in use

    public PriorityOrderQueue(Comparator<? super T> comparator) {
        this.comparator = comparator;
    }

    /**
     * Inserts an item. O(log n).
     *
     * Example (smaller number = more urgent): heap [2, 5, 4], add(1)
     *   put 1 at the end      -> [2, 5, 4, 1]   (1 is the child of 5)
     *   1 < 5, swap with 5    -> [2, 1, 4, 5]
     *   1 < 2, swap with 2    -> [1, 2, 4, 5]   (1 reached the root, stop)
     */
    // Time: O(log n) | Space: O(1), or O(n) on the rare resize | sift up climbs at most log n levels
    public void add(T value) {
        if (size == heap.length) {
            // The array is full: double it. This copy is O(n), but it happens so
            // rarely that add() is still O(log n) on average (amortised).
            heap = Arrays.copyOf(heap, size * 2);
        }
        heap[size] = value;   // place the new item in the first free slot (bottom of the tree)
        siftUp(size);         // move it up to where it belongs
        size++;
    }

    /** Returns the most urgent item without removing it, or null when empty. O(1): it is always at index 0. */
    // Time: O(1) | Space: O(1) | the most urgent item is always at index 0
    public T peek() {
        return size == 0 ? null : at(0);
    }

    /**
     * Removes and returns the most urgent item, or null when empty. O(log n).
     *
     * Example: heap [1, 2, 4, 5], poll()
     *   answer is the root 1
     *   move the last item (5) to the root  -> [5, 2, 4]
     *   5 > smaller child 2, swap           -> [2, 5, 4]   (5 has no children now, stop)
     */
    // Time: O(log n) | Space: O(1) | sift down falls at most log n levels
    public T poll() {
        if (size == 0) {
            return null;
        }
        T top = at(0);           // the root is the most urgent item: this is the answer
        size--;
        heap[0] = heap[size];    // move the last item into the root's place...
        heap[size] = null;       // ...and clear its old slot so it can be garbage collected
        if (size > 0) {
            siftDown(0);         // the new root is probably too low in urgency: push it down
        }
        return top;
    }

    // Time: O(1) | Space: O(1) | returns a stored counter
    public int size() {
        return size;
    }

    // Time: O(1) | Space: O(1) | compares the counter with 0
    public boolean isEmpty() {
        return size == 0;
    }

    /**
     * Every item from most to least urgent, without changing this queue.
     * It copies the heap and polls the copy until it is empty: n polls of
     * O(log n) each, so O(n log n). (This is exactly how "heap sort" works.)
     */
    // Time: O(n log n) | Space: O(n) | n polls of O(log n) each, on a copy of the heap
    public List<T> toSortedList() {
        PriorityOrderQueue<T> copy = new PriorityOrderQueue<>(comparator);
        copy.heap = Arrays.copyOf(heap, heap.length);
        copy.size = size;
        List<T> out = new ArrayList<>(size);
        while (!copy.isEmpty()) {
            out.add(copy.poll());
        }
        return out;
    }

    /**
     * Moves the item at index up the tree until its parent is at least as urgent.
     * Used after add(). Each loop climbs one level, so at most log n swaps.
     */
    // Time: O(log n) | Space: O(1) | one swap per level, and the tree is log n levels tall
    private void siftUp(int index) {
        while (index > 0) {                       // the root (index 0) has no parent
            int parent = (index - 1) / 2;         // where this node's parent lives in the array
            if (comparator.compare(at(index), at(parent)) >= 0) {
                return;                           // parent is already as urgent or more: heap rule holds, stop
            }
            swap(index, parent);                  // this item is more urgent than its parent: move it up
            index = parent;                       // keep checking from its new position
        }
    }

    /**
     * Moves the item at index down the tree until both children are less urgent.
     * Used after poll(). Each loop drops one level, so at most log n swaps.
     */
    // Time: O(log n) | Space: O(1) | one swap per level, at most log n levels
    private void siftDown(int index) {
        while (true) {
            int left = 2 * index + 1;             // left child's position
            int right = left + 1;                 // right child's position
            int smallest = index;                 // assume the current item is the most urgent of the three

            // Is the left child (if it exists) more urgent?
            if (left < size && comparator.compare(at(left), at(smallest)) < 0) {
                smallest = left;
            }
            // Is the right child (if it exists) more urgent than whichever is best so far?
            if (right < size && comparator.compare(at(right), at(smallest)) < 0) {
                smallest = right;
            }
            if (smallest == index) {
                return;                           // neither child is more urgent: heap rule holds, stop
            }
            // Swap with the MORE urgent child. Picking the more urgent one matters:
            // it becomes the parent of the other child, so the heap rule still holds.
            swap(index, smallest);
            index = smallest;                     // keep checking from its new position
        }
    }

    /** Reads the item at an array position as type T (the array itself is Object[] because Java can't make a T[]). */
    // Time: O(1) | Space: O(1) | direct array access by index
    @SuppressWarnings("unchecked")
    private T at(int index) {
        return (T) heap[index];
    }

    /** Exchanges two positions in the array. */
    // Time: O(1) | Space: O(1) | three assignments
    private void swap(int a, int b) {
        Object tmp = heap[a];
        heap[a] = heap[b];
        heap[b] = tmp;
    }
}
