package com.quickbite.dsa;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Top-down merge sort.
 *
 * THE IDEA: DIVIDE AND CONQUER
 *   1. DIVIDE   split the list into two halves
 *   2. CONQUER  sort each half the same way (recursion), until a piece has
 *               0 or 1 items, which is already sorted
 *   3. COMBINE  merge the two sorted halves into one sorted list by
 *               repeatedly taking the smaller of the two front items
 *
 *     [90, 50, 120, 75]
 *     split:  [90, 50]       [120, 75]
 *     split:  [90] [50]      [120] [75]      single items are sorted
 *     merge:  [50, 90]       [75, 120]
 *     merge:  [50, 75, 90, 120]
 *
 * WHY MERGE SORT
 *   - Always O(n log n): the list is halved about log n times, and each
 *     level of merging touches all n items. Quicksort can fall to O(n^2) on
 *     unlucky input; merge sort never does.
 *   - STABLE: items that compare equal keep their original order, so two
 *     orders with the same total stay in the order they arrived.
 *   - Costs O(n) extra memory for one helper buffer.
 *
 * It also counts comparisons, so the staff page can show the real work done.
 */
public final class MergeSort {

    private MergeSort() {
        // Only static methods: nobody needs to create a MergeSort object.
    }

    /** The sorted list plus how many comparisons it took. */
    public record Result<T>(List<T> sorted, long comparisons) {
    }

    /** Returns a new sorted list; the input list is not changed. */
    // Time: O(n log n) best, average and worst | Space: O(n)
    public static <T> List<T> sort(List<T> input, Comparator<? super T> comparator) {
        return sortWithStats(input, comparator).sorted();
    }

    /** Same as sort(), but also reports how many comparisons were made. */
    // Time: O(n log n) | Space: O(n) for the copy and the buffer, plus O(log n) recursion depth
    public static <T> Result<T> sortWithStats(List<T> input, Comparator<? super T> comparator) {
        List<T> work = new ArrayList<>(input);    // a copy we sort in place, so the caller's list is untouched
        List<T> buffer = new ArrayList<>(work);   // helper space for merging, allocated ONCE and reused at every level
        long[] comparisons = {0};                 // a one-element array so the recursive calls can all add to the same counter
        sort(work, buffer, 0, work.size(), comparator, comparisons);
        return new Result<>(work, comparisons[0]);
    }

    /**
     * Sorts the part of the list from index "from" up to (but not including) "to".
     * This is the recursive DIVIDE and CONQUER step.
     */
    // Time: O(n log n) | Space: O(log n) call stack | log n levels of halving, n work per level
    private static <T> void sort(List<T> work, List<T> buffer, int from, int to,
                                 Comparator<? super T> comparator, long[] comparisons) {
        if (to - from < 2) {
            return;   // BASE CASE: 0 or 1 items are already sorted, so stop splitting
        }
        int mid = (from + to) >>> 1;   // the middle; ">>> 1" halves without overflowing like (from + to) / 2 could
        sort(work, buffer, from, mid, comparator, comparisons);   // sort the left half  [from, mid)
        sort(work, buffer, mid, to, comparator, comparisons);     // sort the right half [mid, to)
        merge(work, buffer, from, mid, to, comparator, comparisons);   // COMBINE the two sorted halves
    }

    /**
     * Merges two neighbouring sorted runs, [from, mid) and [mid, to), into one
     * sorted run. This is the COMBINE step.
     *
     * Example: left [50, 90], right [75, 120]
     *   compare 50 vs 75  -> take 50   result [50]
     *   compare 90 vs 75  -> take 75   result [50, 75]
     *   compare 90 vs 120 -> take 90   result [50, 75, 90]
     *   left is used up   -> take 120  result [50, 75, 90, 120]
     */
    // Time: O(to - from) | Space: O(1) extra (reuses the shared buffer) | each item is copied and placed once
    private static <T> void merge(List<T> work, List<T> buffer, int from, int mid, int to,
                                  Comparator<? super T> comparator, long[] comparisons) {
        // Copy both runs into the buffer, so we can write the merged result
        // back into "work" without overwriting items we still need to read.
        for (int i = from; i < to; i++) {
            buffer.set(i, work.get(i));
        }
        int left = from;    // next unused item in the left run
        int right = mid;    // next unused item in the right run
        for (int out = from; out < to; out++) {   // fill each output position in turn
            if (left >= mid) {
                // The left run is used up: everything left is from the right run.
                work.set(out, buffer.get(right++));
            } else if (right >= to) {
                // The right run is used up: everything left is from the left run.
                work.set(out, buffer.get(left++));
            } else {
                comparisons[0]++;   // both runs still have items: compare their front items
                // "<=" takes from the LEFT on ties, which is what keeps the sort stable:
                // an equal item that started earlier (left) stays ahead of one that started later (right).
                if (comparator.compare(buffer.get(left), buffer.get(right)) <= 0) {
                    work.set(out, buffer.get(left++));
                } else {
                    work.set(out, buffer.get(right++));
                }
            }
        }
    }
}
