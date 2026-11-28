package com.quickbite.dsa;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;

/**
 * First-in, first-out (FIFO) queue built on a singly linked list.
 *
 * WHAT IT IS
 *   A queue works like the line at a canteen counter: whoever joins first is
 *   served first. New orders join at the REAR (enqueue) and the kitchen takes
 *   the next order from the FRONT (dequeue).
 *
 * HOW IT IS STORED
 *   Each order sits in a small "node" that also points to the node behind it.
 *   The queue remembers two nodes: head (the front) and tail (the rear).
 *
 *     FRONT  [QB-1011] -> [QB-1012] -> [QB-1013] -> null   REAR
 *             head                       tail
 *
 * WHY THIS DESIGN
 *   Because we keep a pointer to BOTH ends, adding and removing never has to
 *   walk the list, so both are O(1) no matter how many orders are waiting.
 *   Without the tail pointer, enqueue would have to walk to the end: O(n).
 *
 * COST SUMMARY
 *   enqueue O(1) | dequeue O(1) | peek O(1) | size O(1) | toList O(n)
 */
public class OrderQueue<T> implements Iterable<T> {

    /**
     * One link in the chain: the value it holds and the next node behind it.
     * "next" is null for the last node in the queue.
     */
    private static final class Node<T> {
        final T value;   // the order stored in this node (never changes)
        Node<T> next;    // the node behind this one, or null if this is the rear

        Node(T value) {
            this.value = value;
        }
    }

    private Node<T> head; // front: next to be served (null when the queue is empty)
    private Node<T> tail; // rear: most recently added (null when the queue is empty)
    private int size;     // how many orders are waiting; kept up to date so size() is O(1)

    /**
     * Adds a value at the REAR of the queue. O(1).
     *
     * Example: queue is [A, B], enqueue(C)
     *   1. make a new node for C
     *   2. link the old rear (B) to it:  A -> B -> C
     *   3. move tail to C
     */
    // Time: O(1) | Space: O(1) | jumps straight to the tail pointer, never walks the list
    public void enqueue(T value) {
        Node<T> node = new Node<>(value);   // step 1: wrap the value in a new node
        if (tail == null) {
            // The queue was empty, so this node is both the front and the rear.
            head = node;
        } else {
            // Step 2: the current rear now points to the new node.
            tail.next = node;
        }
        tail = node;                        // step 3: the new node is the new rear
        size++;
    }

    /**
     * Removes and returns the value at the FRONT of the queue. O(1).
     *
     * Example: queue is [A, B, C], dequeue()
     *   1. remember A (the answer)
     *   2. move head forward to B:  B -> C
     *   3. return A
     */
    // Time: O(1) | Space: O(1) | jumps straight to the head pointer
    public T dequeue() {
        if (head == null) {
            // Nothing to serve. Failing loudly is safer than silently returning null.
            throw new NoSuchElementException("Queue is empty");
        }
        T value = head.value;   // step 1: the front order is the one we serve
        head = head.next;       // step 2: the node behind it becomes the new front
        if (head == null) {
            // We just removed the last order, so the rear must be cleared too;
            // otherwise tail would still point at a node that is no longer in the queue.
            tail = null;
        }
        size--;
        return value;           // step 3
    }

    /** Looks at the front value without removing it, or null when empty. O(1). */
    // Time: O(1) | Space: O(1) | just reads head
    public T peek() {
        return head == null ? null : head.value;
    }

    /** Number of waiting values. O(1) because we keep a running count. */
    // Time: O(1) | Space: O(1) | returns a stored counter, no counting needed
    public int size() {
        return size;
    }

    // Time: O(1) | Space: O(1) | compares the counter with 0
    public boolean isEmpty() {
        return size == 0;
    }

    /** Copies the contents into a list, front first. O(n): visits every node once. */
    // Time: O(n) | Space: O(n) | visits all n nodes once and copies them into a new list
    public List<T> toList() {
        List<T> out = new ArrayList<>(size);
        for (T value : this) {   // uses iterator() below
            out.add(value);
        }
        return out;
    }

    /**
     * Walks the queue from front to rear without changing it, so the queue can
     * be used in a for-each loop.
     */
    // Time: O(1) to create, O(n) to walk every item | Space: O(1) | only remembers the current node
    @Override
    public Iterator<T> iterator() {
        return new Iterator<>() {
            private Node<T> current = head;   // start at the front

            @Override
            public boolean hasNext() {
                return current != null;       // stop once we walk past the rear
            }

            @Override
            public T next() {
                if (current == null) {
                    throw new NoSuchElementException();
                }
                T value = current.value;
                current = current.next;       // step to the node behind
                return value;
            }
        };
    }
}
                                                        