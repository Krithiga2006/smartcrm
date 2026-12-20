package crm;

import static crm.App.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class Crm {
  final Items items;
  final JdbcTemplate db;
  final ObjectMapper json;
  final JavaMailSender mail;

  Items repository() {
    return items;
  }

  JdbcTemplate sql() {
    return db;
  }

  Crm(Items items, JdbcTemplate db, ObjectMapper json, JavaMailSender mail) {
    this.items = items;
    this.db = db;
    this.json = json;
    this.mail = mail;
  }

  static final Set<String> kinds =
      Set.of(
          "leads",
          "contacts",
          "companies",
          "deals",
          "tasks",
          "meetings",
          "notes",
          "activities",
          "campaigns",
          "emails",
          "email-templates",
          "notifications",
          "automation-rules",
          "scoring-rules",
          "settings");
  static final Set<String> config = Set.of("automation-rules", "scoring-rules", "settings");
  static final Set<String> shared =
      Set.of("email-templates", "automation-rules", "scoring-rules", "settings");
  static final Map<String, String> states =
      Map.of(
          "leads",
          "New|Contacted|Qualified|Unqualified|Lost",
          "tasks",
          "Pending|In Progress|Completed|Cancelled",
          "deals",
          "Prospecting|Qualification|Proposal|Negotiation|Closed Won|Closed Lost",
          "campaigns",
          "Draft|Active|Completed|Cancelled",
          "meetings",
          "Scheduled|Completed|Cancelled",
          "emails",
          "Draft",
          "notifications",
          "Read|Unread",
          "automation-rules",
          "Enabled|Disabled");

  List<Item> list(String k) {
    check(kinds.contains(k), "Unknown resource");
    return me().sales() && !shared.contains(k) || k.equals("notifications")
        ? items.findByKindAndOwner(k, me().id())
        : items.findByKind(k);
  }

  Item read(String k, Long id) {
    var x = items.findById(id).orElseThrow();
    me().require(
            (k == null || x.kind.equals(k))
                && (x.owner == me().id()
                    || !me().sales() && !x.kind.equals("notifications")
                    || shared.contains(x.kind)));
    return x;
  }

  Item rule() {
    return items.findByKind("scoring-rules").getFirst();
  }

  void log(Item x, String action, Object detail, Integer actor) {
    try {
      db.update(
          "insert into events(item,actor,action,details) values(?,?,?,?::jsonb)",
          x.id,
          actor,
          action,
          json.writeValueAsString(detail));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  void automate(Item x, String rule, String stamp, String label, boolean task) {
    var setting =
        items.findByKind("automation-rules").stream()
            .filter(t -> t.name.equals(rule) && "Enabled".equals(t.status))
            .findFirst();
    boolean enabled = setting.isPresent();
    if (!enabled
        || db.update(
                "insert into executions(item,rule,stamp) values(?,?,?) on conflict do nothing",
                x.id,
                rule,
                stamp)
            == 0) return;
    if (!setting.get().get("label").isBlank()) label = setting.get().get("label");
    var y = Item.of(task ? "tasks" : "notifications", label + " · " + x.name, x.owner, x.id);
    y.status = task ? "Pending" : "Unread";
    if (task) {
      String delay = setting.get().get("delay");
      y.due = LocalDate.now().plusDays(delay.isBlank() ? 0 : Integer.parseInt(delay));
      y.data.put(
          "priority",
          setting.get().get("priority").isBlank() ? "High" : setting.get().get("priority"));
    }
    items.save(y);
    log(x, rule, label, null);
    log(setting.get(), "Executed", x.id, null);
    if (task) {
      var notice = Item.of("notifications", "Follow-up created · " + x.name, x.owner, x.id);
      notice.status = "Unread";
      items.save(notice);
    }
  }

  Scoring.Result score(Item x, Item rules, boolean workflow) {
    var r = Scoring.evaluate(x, rules, LocalDate.now());
    boolean hot = !"HOT".equals(x.temperature) && r.temperature().equals("HOT");
    boolean changed =
        !Objects.equals(x.score, r.score()) || !Objects.equals(x.temperature, r.temperature());
    x.score = r.score();
    x.temperature = r.temperature();
    if (x.id == null) items.saveAndFlush(x);
    if (changed || workflow) log(x, "Score", r, null);
    if (hot && workflow && !"Converted".equals(x.status))
      automate(x, "Hot lead", "" + x.version, "Call hot lead", true);
    return r;
  }

  void validateLink(Long id, String kind) {
    if (id != null) read(kind, id);
  }

  void amount(Item x, String k, double max) {
    if (!x.get(k).isBlank()) {
      double n = Double.parseDouble(x.get(k));
      check(n >= 0 && n <= max, "Invalid " + k);
    }
  }

  Item write(String k, Long id, Item in) {
    check(kinds.contains(k), "Unknown resource");
    var u = me();
    u.require(
        (!config.contains(k) || u.admin() && id != null)
            && (!k.equals("notifications") || id != null)
            && (!k.equals("email-templates") || !u.sales()));
    var x = id == null ? new Item() : read(k, id);
    check(x.version == in.version, "This record changed. Refresh and try again.");
    var prev = x.status;
    var owner = x.owner;
    check(
        !"Converted".equals(prev) && (!"emails".equals(k) || id == null || "Draft".equals(prev)),
        "This record is locked");
    if (k.equals("notifications")) {
      x.status = "Read";
      return x;
    }
    x.kind = k;
    x.name = config.contains(k) ? x.name : in.name == null ? "" : in.name.strip();
    check(!x.name.isEmpty() && x.name.length() <= 300, "Enter a name");
    x.owner = in.owner == null ? u.id() : in.owner;
    u.require(!u.sales() || x.owner == u.id());
    check(
        db.queryForObject(
                "select count(*) from users where id=? and active", Integer.class, x.owner)
            == 1,
        "Choose an active owner");
    x.due = in.due;
    x.updated = Instant.now();
    x.status = in.status;
    if (states.containsKey(k)) {
      String[] options = states.get(k).split("[|]");
      if (x.status == null) x.status = options[0];
      check(Arrays.asList(options).contains(x.status), "Invalid status");
    }
    check(
        in.data != null
            && in.data.size() <= 60
            && in.data.values().stream().allMatch(v -> v != null && v.length() <= 30000),
        "Invalid fields");
    String previousWon = x.get("wonDate");
    x.data = new LinkedHashMap<>(in.data);
    if (k.equals("deals")) x.data.put("wonDate", previousWon);
    if (k.equals("automation-rules") && !x.get("delay").isBlank()) {
      int n = Integer.parseInt(x.get("delay"));
      check(n >= 0 && n <= 365, "Delay must be 0–365 days");
    }
    if (k.equals("settings")) java.util.Currency.getInstance(x.get("currency"));
    if (k.equals("leads") || k.equals("contacts")) {
      String[] parts = x.name.split("\\s+", 2);
      x.data.put("firstName", parts[0]);
      x.data.put("lastName", parts.length > 1 ? parts[1] : "");
    }
    if (k.equals("scoring-rules")) {
      var sample = Item.of("leads", "Validation", u.id(), null);
      sample.email = "a@example.org";
      Scoring.evaluate(sample, x, LocalDate.now());
    }
    validateLink(in.company, "companies");
    validateLink(in.campaign, "campaigns");
    validateLink(in.parent, null);
    x.company = in.company;
    x.campaign = in.campaign;
    x.parent = in.parent;
    if (x.parent != null) {
      var p = read(null, x.parent);
      check(
          Set.of("contacts", "companies", "leads", "deals", "campaigns").contains(p.kind)
              && !x.parent.equals(id),
          "Invalid relationship");
    }
    x.email = in.email == null || in.email.isBlank() ? null : in.email.strip().toLowerCase();
    if (k.equals("leads") || k.equals("contacts") || x.email != null)
      check(
          x.email != null
              && x.email.matches("[^\\s@]+@[^\\s@]+[.][^\\s@]+")
              && x.email.length() < 255,
          "Enter a valid email");
    if (k.equals("deals")) {
      if ("Closed Won".equals(x.status))
        x.data.put(
            "wonDate",
            "Closed Won".equals(prev) && !x.get("wonDate").isBlank()
                ? x.get("wonDate")
                : LocalDate.now().toString());
      else x.data.remove("wonDate");
      amount(x, "value", 1e12);
      amount(x, "probability", 100);
      check(
          !"Closed Lost".equals(x.status) || !x.get("reason").isBlank(),
          "Enter a reason for the loss");
    }
    if (k.equals("tasks") || k.equals("meetings")) check(x.due != null, "Select a date");
    if (k.equals("campaigns")) {
      amount(x, "budget", 1e12);
      amount(x, "minimum", 100);
      if (!x.get("start").isBlank() && x.due != null)
        check(!x.due.isBefore(LocalDate.parse(x.get("start"))), "Check campaign dates");
    }
    if (k.equals("leads")) {
      check(
          Set.of(
                  "Website",
                  "Referral",
                  "Social Media",
                  "Email Campaign",
                  "Direct Inquiry",
                  "Event",
                  "Advertisement",
                  "Other")
              .contains(x.get("source")),
          "Select a valid source");
      check(List.of("Low", "Medium", "High").contains(x.get("engagement")), "Select engagement");
      score(x, rule(), true);
    }
    items.saveAndFlush(x);
    log(
        x,
        id == null
            ? "Created"
            : Objects.equals(prev, x.status) ? "Updated" : prev + " → " + x.status,
        config.contains(k) ? x.data : x.name,
        u.id());
    if (k.equals("leads") && !Objects.equals(owner, x.owner))
      automate(x, "Assignment", "" + x.version, "Lead assigned", false);
    if (k.equals("scoring-rules")) for (var l : items.findByKind("leads")) score(l, x, true);
    if (x.parent != null) {
      var parent = read(null, x.parent);
      log(parent, k, x.name, u.id());
      if ("leads".equals(parent.kind) && "activities".equals(k) && id == null) {
        parent.data.put("activity", LocalDate.now().toString());
        parent.updated = Instant.now();
        score(parent, rule(), true);
      }
    }
    if (k.equals("deals") && !Objects.equals(prev, x.status))
      automate(x, "Stage change", "" + x.version, "Stage · " + x.status, false);
    return x;
  }

  void remove(String k, long id) {
    var x = read(k, id);
    me().require(!config.contains(k) && (!shared.contains(k) || !me().sales()));
    check(!k.equals("emails") || "Draft".equals(x.status), "Keep outbound history");
    log(x, "Deleted", x.name, me().id());
    items.delete(x);
  }

  Item convert(long id) {
    var l = read("leads", id);
    check("Qualified".equals(l.status), "Qualify the lead before conversion");
    var c =
        items.findByParent(id).stream()
            .filter(p -> p.kind.equals("contacts") && p.owner.equals(l.owner))
            .findFirst()
            .orElseGet(() -> Item.of("contacts", l.name, l.owner, id));
    c.company = l.company;
    c.campaign = l.campaign;
    c.email = l.email;
    boolean optedOut = "Unsubscribed".equals(c.get("consent"));
    c.data.putAll(l.data);
    if (optedOut) c.data.put("consent", "Unsubscribed");
    items.save(c);
    var d = Item.of("deals", l.name + " opportunity", l.owner, c.id);
    d.status = "Prospecting";
    d.company = c.company;
    d.campaign = c.campaign;
    d.data.put("probability", "10");
    items.save(d);
    l.status = "Converted";
    l.updated = Instant.now();
    log(l, "Converted", Map.of("contact", c.id, "deal", d.id), me().id());
    log(d, "Created", d.status, me().id());
    return d;
  }

  Item send(Item x) {
    check(
        "Draft".equals(x.status) && x.parent != null && !x.get("body").isBlank(),
        "Select recipient and enter a message");
    var p = read(null, x.parent);
    check(
        db.queryForObject(
                "select count(*) from items where kind in ('leads','contacts') and"
                    + " lower(email)=lower(?) and data->>'consent'='Unsubscribed'",
                Integer.class,
                p.email)
            == 0,
        "Recipient unsubscribed");
    check(Set.of("leads", "contacts").contains(p.kind) && p.email != null, "Choose a customer");
    check(
        !"Unsubscribed".equals(p.get("consent"))
            && (x.campaign == null || "Subscribed".equals(p.get("consent"))),
        "Recipient has no marketing consent");
    check(!x.name.matches("(?s).*[\\r\\n].*"), "Invalid subject");
    x.email = p.email;
    x.status = "Local preview";
    items.flush();
    if ("smtp".equals(env("MAIL_MODE", "local"))) {
      var msg = new SimpleMailMessage();
      msg.setFrom(env("SMTP_FROM", ""));
      msg.setTo(p.email);
      msg.setSubject(x.name);
      msg.setText(x.get("body"));
      try {
        mail.send(msg);
        x.status = "Sent";
      } catch (MailException e) {
        x.status = "Failed";
      }
    }
    log(p, "Email · " + x.status, x.name, me().id());
    return x;
  }

  @Transactional
  @Scheduled(initialDelay = 60000, fixedDelay = 3600000)
  public void sweep() {
    var today = LocalDate.now();
    var rules = rule();
    for (var l : items.findByKind("leads")) {
      score(l, rules, true);
      var last = l.get("activity").isBlank() ? l.created : LocalDate.parse(l.get("activity"));
      if (!last.isAfter(today.minusDays(7))
          && !Set.of("Converted", "Lost", "Unqualified").contains(l.status))
        automate(l, "Inactivity", last.toString(), "Reconnect", true);
    }
    for (String k : List.of("tasks", "deals", "meetings", "leads"))
      for (var x : items.findByKind(k))
        if (x.due != null
            && !x.due.isBefore(today)
            && !x.due.isAfter(today.plusDays(1))
            && !Set.of("Completed", "Cancelled", "Closed Won", "Closed Lost", "Converted", "Lost")
                .contains(x.status))
          automate(x, "Upcoming", x.due.toString(), "Due " + x.due, false);
    for (String k : List.of("tasks", "deals"))
      for (var x : items.findByKind(k))
        if (x.due != null
            && x.due.isBefore(today)
            && !Set.of("Completed", "Cancelled", "Closed Won", "Closed Lost").contains(x.status))
          automate(x, "Overdue", x.due.toString(), "Overdue", false);
  }
}
