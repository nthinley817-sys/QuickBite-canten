package com.quickbite.dsa;

import java.util.ArrayList;
import java.util.List;

/**
 * Hash table that resolves collisions by separate chaining.
 *
 * WHAT IT IS
 *   A hash table stores key -> value pairs (for example "upper-M001" -> Momo)
 *   so a value can be found from its key in about one step, instead of
 *   searching through every item.
 *
 * HOW IT WORKS
 *   1. HASH   turn the key into a number:            hash("QB-1042") = 805944089
 *   2. BUCKET  squeeze that number into the array:   805944089 mod 8 = 1
 *   3. CHAIN   each bucket holds a small linked list ("chain") of the entries
 *              whose keys landed there. Two keys landing in the same bucket is
 *              a COLLISION; chaining handles it by just adding to that list.
 *
 *   Real example from the Upper Canteen menu with 32 buckets: "upper-M001"
 *   and "upper-M012" both hash to bucket 15, so they share one chain.
 *
 *     buckets[14] -> null
 *     buckets[15] -> [upper-M001 / upper-M012 chain] -> null   (a collision: 2 entries)
 *     buckets[16] -> ...
 *
 *   A lookup hashes the key, jumps straight to one bucket, and walks only that
 *   short chain. With keys spread out evenly that is O(1) on average. The worst
 *   case (every key in one bucket) would be O(n).
 *
 * HOW IT STAYS FAST: RESIZING
 *   The LOAD FACTOR is entries / buckets (how full the table is). Once it goes
 *   above the maximum (0.75), the bucket array DOUBLES and every entry is
 *   REHASHED into its new bucket, so chains stay short. A resize is O(n), but
 *   because the table doubles each time it happens rarely, so put() stays
 *   O(1) amortised (on average over many puts).
 *
 * COST SUMMARY
 *   put / get / remove O(1) average, O(n) worst | resize O(n), rare
 */
public class ChainedHashTable<K, V> {

    /** One key/value pair, plus a link to the next entry in the same bucket's chain. */
    private static final class Entry<K, V> {
        final K key;        // the key never changes once stored
        V value;            // the value can be replaced by put()
        Entry<K, V> next;   // next entry in this bucket's chain, or null at the end

        Entry(K key, V value, Entry<K, V> next) {
            this.key = key;
            this.value = value;
            this.next = next;
        }
    }

    /**
     * Result of a lookup, with how much work it took: the value (null if not
     * found), which bucket was checked, and how many keys were compared.
     */
    public record Lookup<V>(V value, int bucket, int comparisons) {
        public boolean found() {
            return value != null;
        }
    }

    /** Grow once entries per bucket go past this, the same default java.util.HashMap uses. */
    public static final double DEFAULT_MAX_LOAD_FACTOR = 0.75;

    private Entry<K, V>[] buckets;          // buckets[i] is the first entry of bucket i's chain (or null)
    private final int initialBucketCount;   // the starting size, kept so the page can show how much it grew
    private final double maxLoadFactor;     // grow when size / buckets goes above this
    private int size;                       // number of key/value pairs stored
    private int resizes;                    // how many times the bucket array has doubled

    public ChainedHashTable(int initialBucketCount) {
        this(initialBucketCount, DEFAULT_MAX_LOAD_FACTOR);
    }

    /** Pass Double.POSITIVE_INFINITY as maxLoadFactor for a table that never grows. */
    public ChainedHashTable(int initialBucketCount, double maxLoadFactor) {
        if (initialBucketCount < 1) {
            throw new IllegalArgumentException("initialBucketCount must be at least 1");
        }
        if (!(maxLoadFactor > 0)) {   // written this way so NaN is rejected too
            throw new IllegalArgumentException("maxLoadFactor must be positive");
        }
        this.initialBucketCount = initialBucketCount;
        this.maxLoadFactor = maxLoadFactor;
        this.buckets = newBuckets(initialBucketCount);   // every bucket starts empty (null)
    }

    /** Makes an empty bucket array. (Java can't create a generic array directly, hence the cast.) */
    @SuppressWarnings("unchecked")
    private static <K, V> Entry<K, V>[] newBuckets(int count) {
        return (Entry<K, V>[]) new Entry[count];
    }

    /**
     * STEP 1: HASH. Turns a key into a number.
     *
     * Polynomial rolling hash for strings: for each character c, h = 31 * h + c.
     *   "AB" -> h = 0
     *        -> h = 31 * 0  + 'A'(65) = 65
     *        -> h = 31 * 65 + 'B'(66) = 2081
     * Multiplying by 31 makes every character's POSITION matter, so "QB-1011"
     * and "QB-1012" (or "AB" and "BA") get different numbers. 31 is an odd
     * prime, which spreads values well, and 31 * h is cheap: (h << 5) - h.
     * If h grows past the int limit it simply wraps around; that is fine for hashing.
     * Other key types use their own hashCode().
     */
    // Time: O(k), k = key length (about 7-10 characters, so effectively O(1)) | Space: O(1)
    static int hash(Object key) {
        if (key instanceof String s) {
            int h = 0;
            for (int i = 0; i < s.length(); i++) {
                h = 31 * h + s.charAt(i);
            }
            return h;
        }
        return key.hashCode();
    }

    /**
     * STEP 2: BUCKET. Squeezes the hash into 0 .. buckets.length - 1.
     * The hash can be negative (after wrapping), and Java's % keeps the sign
     * (-7 % 8 = -7, which is not a valid index). floorMod always gives a
     * value from 0 upward (floorMod(-7, 8) = 1).
     */
    // Time: O(k) for the hash, then O(1) for floorMod | Space: O(1)
    public int bucketOf(K key) {
        return Math.floorMod(hash(key), buckets.length);
    }

    /**
     * Inserts a key/value pair, or replaces the value if the key is already there.
     * Returns the previous value, or null. O(1) average.
     */
    // Time: O(1) average, O(n) worst case, O(1) amortised including resizes | Space: O(1) per entry
    public V put(K key, V value) {
        int b = bucketOf(key);   // steps 1 and 2: which bucket this key belongs in

        // Walk that bucket's chain: if the key is already stored, just update its value.
        for (Entry<K, V> e = buckets[b]; e != null; e = e.next) {
            if (e.key.equals(key)) {
                V old = e.value;
                e.value = value;
                return old;      // replaced, so the size doesn't change and no resize is needed
            }
        }

        // STEP 3: CHAIN. A new key: add it at the HEAD of the chain. Adding at the
        // head is O(1) (no need to walk to the end), and the old chain hangs off it.
        buckets[b] = new Entry<>(key, value, buckets[b]);
        size++;

        // Too full? Double the buckets so the chains stay short.
        if (loadFactor() > maxLoadFactor) {
            resize(buckets.length * 2);
        }
        return null;
    }

    /**
     * Moves every entry into a new, bigger bucket array. O(n).
     *
     * Every entry must be REHASHED, because its bucket depends on the bucket
     * count: with 8 buckets a hash of 13 goes to bucket 13 mod 8 = 5, but with
     * 16 buckets it goes to 13 mod 16 = 13.
     */
    // Time: O(n) | Space: O(n) for the new bucket array | every entry is rehashed once
    private void resize(int newBucketCount) {
        Entry<K, V>[] old = buckets;
        buckets = newBuckets(newBucketCount);          // start with all-empty, bigger buckets
        for (Entry<K, V> head : old) {                 // for every old bucket...
            for (Entry<K, V> e = head; e != null; e = e.next) {   // ...and every entry in its chain
                int b = bucketOf(e.key);               // same key, new bucket count, so usually a new bucket
                buckets[b] = new Entry<>(e.key, e.value, buckets[b]);   // add at the head of its new chain
            }
        }
        resizes++;
    }

    /** Returns the value for a key, or null if it isn't stored. O(1) average. */
    // Time: O(1) average, O(n) worst case | Space: O(1) | walks one bucket's chain
    public V get(K key) {
        return lookup(key).value();
    }

    /**
     * Like get(), but also reports which bucket was checked and how many keys
     * were compared (the staff page shows this to prove lookups are cheap).
     */
    // Time: O(1) average, O(n) worst case | Space: O(1) | walks one bucket's chain
    public Lookup<V> lookup(K key) {
        int b = bucketOf(key);   // jump straight to the one bucket that could hold this key
        int comparisons = 0;
        for (Entry<K, V> e = buckets[b]; e != null; e = e.next) {   // walk only that chain
            comparisons++;
            if (e.key.equals(key)) {
                return new Lookup<>(e.value, b, comparisons);       // found it
            }
        }
        return new Lookup<>(null, b, comparisons);                  // reached the end of the chain: not stored
    }

    // Time: O(1) average | Space: O(1) | one lookup
    public boolean containsKey(K key) {
        return lookup(key).found();
    }

    /**
     * Removes a key. Returns its value, or null if it wasn't there. O(1) average.
     *
     * Removing from a linked list means making the entry BEFORE it skip over it:
     *   before:  prev -> e -> next
     *   after:   prev ---------> next
     */
    // Time: O(1) average, O(n) worst case | Space: O(1) | walks one chain, then relinks one pointer
    public V remove(K key) {
        int b = bucketOf(key);
        Entry<K, V> prev = null;   // the entry before e in the chain (null while e is the first one)
        for (Entry<K, V> e = buckets[b]; e != null; prev = e, e = e.next) {
            if (e.key.equals(key)) {
                if (prev == null) {
                    buckets[b] = e.next;   // e was the head: the bucket now starts at the next entry
                } else {
                    prev.next = e.next;    // e was in the middle or at the end: unlink it
                }
                size--;
                return e.value;
            }
        }
        return null;               // the key was never stored
    }

    // Time: O(1) | Space: O(1) | returns a stored counter
    public int size() {
        return size;
    }

    // Time: O(1) | Space: O(1)
    public int bucketCount() {
        return buckets.length;
    }

    // Time: O(1) | Space: O(1)
    public int initialBucketCount() {
        return initialBucketCount;
    }

    /** How many times the bucket array has doubled. */
    // Time: O(1) | Space: O(1)
    public int resizes() {
        return resizes;
    }

    // Time: O(1) | Space: O(1)
    public double maxLoadFactor() {
        return maxLoadFactor;
    }

    /** Stored entries per bucket, e.g. 20 entries in 32 buckets = 0.625. */
    // Time: O(1) | Space: O(1) | one division
    public double loadFactor() {
        return (double) size / buckets.length;
    }

    /** The values in each bucket, in chain order, for display on the staff page. O(n + buckets). */
    // Time: O(n + b), b = number of buckets | Space: O(n + b) | visits every bucket and entry
    public List<List<V>> bucketContents() {
        List<List<V>> out = new ArrayList<>(buckets.length);
        for (Entry<K, V> head : buckets) {
            List<V> chain = new ArrayList<>();
            for (Entry<K, V> e = head; e != null; e = e.next) {
                chain.add(e.value);
            }
            out.add(chain);
        }
        return out;
    }

    /** Entries that had to share a bucket with an earlier one: a chain of 3 counts as 2 collisions. */
    // Time: O(n + b) | Space: O(n + b) | builds bucketContents, then counts
    public int collisions() {
        int total = 0;
        for (List<V> chain : bucketContents()) {
            total += Math.max(0, chain.size() - 1);
        }
        return total;
    }

    /** Length of the longest chain: the worst number of comparisons any lookup needs right now. */
    // Time: O(n + b) | Space: O(n + b) | builds bucketContents, then finds the max
    public int longestChain() {
        int longest = 0;
        for (List<V> chain : bucketContents()) {
            longest = Math.max(longest, chain.size());
        }
        return longest;
    }
}
