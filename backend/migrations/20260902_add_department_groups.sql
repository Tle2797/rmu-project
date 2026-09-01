BEGIN;

CREATE TABLE IF NOT EXISTS public.department_groups (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    display_order integer NOT NULL DEFAULT 0,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_department_groups_name
    ON public.department_groups (lower(btrim(name)));

INSERT INTO public.department_groups (name, display_order, is_active)
VALUES
    ('คณะที่เปิดสอน', 5, true),
    ('สำนักงานอธิการบดี', 6, true),
    ('สำนัก', 7, true),
    ('หน่วยงานอื่นๆ', 8, true)
ON CONFLICT DO NOTHING;

ALTER TABLE public.departments
    ADD COLUMN IF NOT EXISTS department_group_id bigint;

UPDATE public.departments AS d
SET department_group_id = g.id,
    updated_at = now()
FROM public.department_groups AS g
WHERE g.name = CASE
    WHEN d.name IN (
        'คณะวิทยาศาสตร์และเทคโนโลยี',
        'คณะครุศาสตร์',
        'คณะวิทยาการจัดการ',
        'คณะมนุษยศาสตร์และสังคมศาสตร์',
        'คณะเทคโนโลยีการเกษตร',
        'คณะรัฐศาสตร์และรัฐประศาสนศาสตร์',
        'คณะนิติศาสตร์',
        'คณะวิศวกรรมศาสตร์',
        'บัณฑิตวิทยาลัย',
        'คณะพยาบาลศาสตร์'
    ) THEN 'คณะที่เปิดสอน'
    WHEN d.name IN (
        'สำนักงานอธิการบดี',
        'กองพัฒนานักศึกษา',
        'กองบริหารงานบุคคล',
        'กองคลัง',
        'ศูนย์เทคโนโลยีดิจิทัลและนวัตกรรม',
        'กองกลาง',
        'กองนโยบายและแผน',
        'ศูนย์สหกิจศึกษาและพัฒนอาชีพ'
    ) THEN 'สำนักงานอธิการบดี'
    WHEN d.name IN (
        'สำนักวิทยบริการและเทคโนโลยีสารสนเทศ',
        'สำนักส่งเสริมวิชาการและงานทะเบียน',
        'สถาบันวิจัยและพัฒนา',
        'สำนักศิลปะและวัฒนธรรม'
    ) THEN 'สำนัก'
    ELSE 'หน่วยงานอื่นๆ'
END
AND d.department_group_id IS DISTINCT FROM g.id;

ALTER TABLE public.departments
    ALTER COLUMN department_group_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_departments_department_group
    ON public.departments (department_group_id);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.departments'::regclass
          AND conname = 'departments_department_group_id_fkey'
    ) THEN
        ALTER TABLE public.departments
            ADD CONSTRAINT departments_department_group_id_fkey
            FOREIGN KEY (department_group_id)
            REFERENCES public.department_groups(id)
            ON DELETE RESTRICT;
    END IF;
END
$$;

COMMIT;
